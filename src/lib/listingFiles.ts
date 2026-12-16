import type { PromptKind } from "@/data/prompts";

/**
 * A listing is one Markdown file or a folder of them: the main file (a prompt, a skill's SKILL.md, an agent) plus
 * extra files beside it, such as a skill's references/forms.md. The database keeps the main file in `file_name` and
 * `content` and the others in `extra_files` (supabase/migrations/20261211000000_add_extra_files.sql); the rules
 * below mirror are_extra_files() there. Keep the two in step. Plain functions, no I/O, safe in the browser.
 */

/** An extra file as stored: its path inside the listing's folder and its text. */
export interface ExtraFile {
  path: string;
  content: string;
}

/** An extra file as a listing page shows it. */
export interface ListingExtraFile {
  path: string;
  /** Its text in the reader's language (a reviewer's translation when there is one); null on a paid listing. */
  content: string | null;
  lineCount: number;
  /** True when `content` is a reviewer's translation rather than the original. */
  translated: boolean;
}

/** At most this many extra files, besides the main file. */
export const MAX_EXTRA_FILES = 20;
/** Characters of every file together, the main file included (the database counts characters). */
export const MAX_LISTING_CHARACTERS = 1_048_576;
/** Characters of one file; the upload form checks the same limit in bytes (MAX_FILE_BYTES). */
export const MAX_FILE_CHARACTERS = 204_800;
export const EXTRA_FILE_PATH_MAX_LENGTH = 160;
/**
 * Up to four folders deep; every part starts with a letter or a digit (so no "..", no hidden files, no absolute
 * path) and the file ends in .md.
 */
export const EXTRA_FILE_PATH_PATTERN = /^(?:[A-Za-z0-9][A-Za-z0-9._-]*\/){0,4}[A-Za-z0-9][A-Za-z0-9._-]*\.md$/i;

/** The main file's name inside the listing's folder: a skill's is always SKILL.md, as agents expect. */
export function entry_file_name(kind: PromptKind, file_name: string): string {
  return kind === "skill" ? "SKILL.md" : file_name;
}

/** Byte order for the ASCII paths the pattern allows, the order the database sorts and hashes them in. */
export function compare_paths(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}

/** A stored value as extra files, sorted by path; anything malformed is left out. */
export function read_extra_files(value: unknown): ExtraFile[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item: unknown) => {
      if (typeof item !== "object" || item === null) return [];
      const { path, content } = item as Record<string, unknown>;
      return typeof path === "string" && typeof content === "string" ? [{ path, content }] : [];
    })
    .sort((first, second) => compare_paths(first.path, second.path));
}

/** One file of a listing: the main file for a null path, otherwise the extra file at that path (null if none). */
export function get_listing_file(content: string, extra_files: ExtraFile[], path: string | null): string | null {
  if (path === null) return content;
  return extra_files.find((file) => file.path === path)?.content ?? null;
}

/** What is wrong with a list of extra files, as a validation key; null when it is valid. */
export type ExtraFilesIssue = "filesTooMany" | "filePath" | "filesTooLarge" | "fileTooLarge" | "fileEmpty";

/**
 * The database's rules for extra files (are_extra_files), with `size` in characters on the server and in bytes on
 * the form (close enough for Markdown; the server has the last word). `entry_name` is the main file's name in the
 * folder (entry_file_name) and `entry_size` its size.
 */
export function check_extra_files(
  files: { path: string; size: number; is_blank?: boolean }[],
  entry_name: string,
  entry_size: number,
): ExtraFilesIssue | null {
  if (files.length > MAX_EXTRA_FILES) return "filesTooMany";
  const seen = new Set<string>();
  for (const file of files) {
    const key = file.path.toLowerCase();
    if (
      file.path.length > EXTRA_FILE_PATH_MAX_LENGTH ||
      !EXTRA_FILE_PATH_PATTERN.test(file.path) ||
      key === entry_name.toLowerCase() ||
      seen.has(key)
    ) {
      return "filePath";
    }
    seen.add(key);
    if (file.size === 0 || file.is_blank) return "fileEmpty";
    if (file.size > MAX_FILE_CHARACTERS) return "fileTooLarge";
  }
  const total = files.reduce((sum, file) => sum + file.size, entry_size);
  return total > MAX_LISTING_CHARACTERS ? "filesTooLarge" : null;
}

/** One file of a listing, named the way pages show it: the main file by its file name, the others by path. */
export interface NamedListingFile {
  /** Null for the main file; the extra file's path otherwise (how comments and translations name it). */
  path: string | null;
  name: string;
  content: string;
}

/** Every file of a listing, the main file first, then the extra files by path. */
export function list_listing_files(file_name: string, content: string, extra_files: ExtraFile[]): NamedListingFile[] {
  return [
    { path: null, name: file_name, content },
    ...extra_files.map((file) => ({ path: file.path, name: file.path, content: file.content })),
  ];
}
