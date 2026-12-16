import type { PromptKind } from "@/data/prompts";

/**
 * What reading a picked folder (or several files) gives: the Markdown files by path with the main file chosen (the
 * form's PostFiles when they are browser Files), and what was left out.
 */
export interface ReadPickedFiles<Picked> {
  files: { items: { path: string; file: Picked }[]; entry_path: string | null };
  /** Paths left out: not Markdown, hidden (a part starting with "."), or inside node_modules. */
  skipped: string[];
}

/** A file as the browser hands it over: its name and, when it comes from a picked folder, its path in it. */
interface PickedFile {
  name: string;
  webkitRelativePath?: string;
}

/**
 * The listing's files from what the author picked: a folder (each file's path in it, without the folder's own
 * name) or files picked one by one (each at the top, by name). Only Markdown files are kept. The main file starts
 * as the usual one: SKILL.md for a skill, the only file at the top, or the first at the top by name; the author
 * can choose another (it must be at the top of the folder).
 */
export function read_picked_files<Picked extends PickedFile>(
  picked: Picked[],
  kind: PromptKind,
): ReadPickedFiles<Picked> {
  const items: { path: string; file: Picked }[] = [];
  const skipped: string[] = [];
  for (const file of picked) {
    const relative = file.webkitRelativePath ?? "";
    // "my-skill/references/forms.md" → "references/forms.md"; files picked one by one have no folder.
    const path = relative.includes("/") ? relative.slice(relative.indexOf("/") + 1) : file.name;
    const parts = path.split("/");
    if (parts.some((part) => part.startsWith(".") || part === "node_modules") || !/\.md$/i.test(file.name)) {
      skipped.push(path);
      continue;
    }
    items.push({ path, file });
  }
  items.sort((first, second) => (first.path < second.path ? -1 : first.path > second.path ? 1 : 0));
  return {
    files: { items, entry_path: default_entry_path(items, kind) },
    skipped,
  };
}

/** The main file a folder starts with, among the files at its top; null when there are none. */
export function default_entry_path(items: { path: string }[], kind: PromptKind): string | null {
  const top = items.filter((item) => !item.path.includes("/"));
  const skill = top.find((item) => item.path.toLowerCase() === "skill.md");
  if (skill && (kind === "skill" || top.length > 1)) return skill.path;
  return top[0]?.path ?? null;
}
