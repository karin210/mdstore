import "server-only";
import type { PromptKind } from "@/data/prompts";
import { check_extra_files, compare_paths, entry_file_name, type ExtraFile } from "@/lib/listingFiles";
import { get_post_file_name } from "@/lib/postFileName";
import {
  checkFileContent,
  to_files_issue,
  type PromptPostField,
  type ValidationIssue,
} from "@/lib/validation/promptPost";

export type FieldErrors = Partial<Record<PromptPostField, ValidationIssue>>;

function read_list(formData: FormData, field: string): string[] {
  return formData.getAll(field).filter((value) => typeof value === "string");
}

/** The usernames a new post names as co-authors (one `coauthor` entry each). */
export function read_coauthors(formData: FormData): string[] {
  return read_list(formData, "coauthor");
}

/** The output examples the form sends as two parallel lists: the storage paths, and a caption for each. */
function read_output_examples(formData: FormData): { path: string; caption: string }[] {
  const captions = read_list(formData, "outputExampleCaption");
  return read_list(formData, "outputExample").map((path, index) => ({ path, caption: captions[index] ?? "" }));
}

/** The extra files the form sends as two parallel lists: the files, and each one's path in the folder. */
function read_extra_file_fields(formData: FormData): { path: string; file: File }[] {
  const paths = read_list(formData, "extraFilePath");
  return formData
    .getAll("extraFile")
    .flatMap((file, index) => (file instanceof File ? [{ path: paths[index] ?? "", file }] : []));
}

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

/**
 * Only the known fields are read from the request; anything else in it is ignored, including the tools and
 * models a prompt was tested with: the staff provide those, not the authors.
 * `with_note` adds the optional "what changed" note of a revision.
 */
export function readSubmission(formData: FormData, with_note = false): Record<string, unknown> {
  const submission: Record<string, unknown> = {
    kind: readText(formData, "kind"),
    title: readText(formData, "title"),
    tagline: readText(formData, "tagline"),
    summary: readText(formData, "summary"),
    category: readText(formData, "category"),
    meantFor: readText(formData, "meantFor"),
    highlights: readText(formData, "highlights"),
    usageSteps: readText(formData, "usageSteps"),
    file: formData.get("file"),
    extraFiles: read_extra_file_fields(formData),
    outputExamples: read_output_examples(formData),
  };
  if (with_note) submission.note = readText(formData, "note");
  return submission;
}

/** Zod issues as one guidance per field (the first one), the way the forms show them. */
export function toFieldErrors(issues: { path: PropertyKey[]; message: string; params?: unknown }[]): FieldErrors {
  const fieldErrors: FieldErrors = {};
  issues.forEach((issue) => {
    const field = issue.path[0] as PromptPostField;
    if (fieldErrors[field]) return;
    const params = "params" in issue ? (issue.params as ValidationIssue["values"]) : undefined;
    fieldErrors[field] = { key: issue.message as ValidationIssue["key"], values: params };
  });
  return fieldErrors;
}

/** The file as UTF-8 text, or null when it isn't valid UTF-8 (a binary renamed to .md). */
export async function readMarkdown(file: File): Promise<string | null> {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return null;
  }
}

export function getFileName(file: File, slug: string): string {
  return get_post_file_name(file.name, slug);
}

/**
 * The extra files of a submission as stored (sorted by path), or what is wrong with them: each one valid UTF-8
 * and not blank, and the list within the database's rules (src/lib/listingFiles.ts) next to a main file stored as
 * `file_name` with `content`.
 */
export async function read_submitted_extra_files(
  files: { path: string; file: File }[],
  kind: PromptKind,
  file_name: string,
  content: string,
): Promise<{ files: ExtraFile[] } | { issue: ValidationIssue }> {
  const extra_files: ExtraFile[] = [];
  for (const { path, file } of files) {
    const text = await readMarkdown(file);
    if (text === null) return { issue: { key: "fileType" } };
    const issue = checkFileContent(text);
    if (issue) return { issue };
    extra_files.push({ path, content: text });
  }
  const issue = check_extra_files(
    extra_files.map((file) => ({ path: file.path, size: file.content.length })),
    entry_file_name(kind, file_name),
    content.length,
  );
  if (issue) return { issue: to_files_issue(issue) };
  return { files: extra_files.sort((first, second) => compare_paths(first.path, second.path)) };
}
