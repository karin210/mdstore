import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { confirm, type ConfirmAnswer } from "./confirm.js";
import type { CommandContext } from "./context.js";
import { hash_file, IntegrityError, sha256_hex, verify_sha256 } from "./hash.js";
import type { Tool } from "./kinds.js";
import type { LockEntry, LockedFile } from "./lockfile.js";
import { assert_real_path_inside, resolve_inside_root } from "./paths.js";
import type { InstallPlan } from "./targets.js";
import type { PromptDetails } from "./validation.js";

/** The user declined (or couldn't be asked) to overwrite a file; nothing was written. */
export class InstallCancelledError extends Error {}

export interface InstallInput {
  root: string;
  details: PromptDetails;
  /** The downloaded main .md, checked against details.sha256 before anything is written. */
  content: string;
  /** The downloaded extra files, by their path in the listing's folder; each checked against its sha256. */
  extra_files?: { path: string; content: string }[];
  tool: Tool;
  plan: InstallPlan;
  assume_yes: boolean;
  /** The lockfile entry of an earlier install: its files are replaced without asking while unedited. */
  previous?: LockEntry;
  ask?: (question: string, assume_yes: boolean) => Promise<ConfirmAnswer>;
}

export interface InstallResult {
  entry: LockEntry;
  /** False when every file on disk was already identical. */
  wrote_file: boolean;
  /** Extra files of an earlier install that the listing no longer has, removed because they were unedited. */
  removed: string[];
  /** Ones that were edited since, so they were kept. */
  kept: string[];
}

/** One file to write: where (project-relative, `/` separators), its text and its hash. */
interface PlannedFile {
  file: string;
  absolute: string;
  content: string;
  sha256: string;
}

/** Whether the earlier install wrote exactly this file at this path (so replacing it loses nothing). */
function is_unedited_copy(previous: LockEntry | undefined, file: string, existing_hash: string): boolean {
  if (!previous) return false;
  if (previous.path === file) return previous.sha256 === existing_hash;
  return (previous.extra_files ?? []).some((locked) => locked.path === file && locked.sha256 === existing_hash);
}

/** Returns when the file may be replaced; throws InstallCancelledError otherwise. */
async function confirm_overwrite(input: InstallInput, file: string, existing_hash: string): Promise<void> {
  if (is_unedited_copy(input.previous, file, existing_hash)) return;

  const answer = await (input.ask ?? confirm)(`${file} already exists and differs. Overwrite it?`, input.assume_yes);
  if (answer === "yes") return;
  if (answer === "not_interactive") {
    throw new InstallCancelledError(`${file} already exists. Run again with --yes to overwrite it.`);
  }
  throw new InstallCancelledError(`Left ${file} as it was.`);
}

/**
 * The files to write: the main file where the plan says, and each extra file at its path beside it (in the main
 * file's folder), every one checked against the hash the API announced and kept inside the project root.
 */
function plan_files(input: InstallInput): PlannedFile[] {
  const { root, details, content, plan } = input;
  if (details.sha256 === null) throw new InstallCancelledError(`"${details.slug}" can't be installed: it is paid.`);
  verify_sha256(content, details.sha256, details.slug);
  const planned: PlannedFile[] = [
    { file: plan.file, absolute: resolve_inside_root(root, plan.file), content, sha256: sha256_hex(content) },
  ];

  const downloaded = new Map((input.extra_files ?? []).map((file) => [file.path, file.content]));
  const folder = path.posix.dirname(plan.file);
  for (const extra of details.extraFiles) {
    const text = downloaded.get(extra.path);
    if (text === undefined || extra.sha256 === null) {
      throw new IntegrityError(`The download of "${details.slug}" is missing ${extra.path}. Nothing was written.`);
    }
    verify_sha256(text, extra.sha256, `${details.slug}/${extra.path}`);
    const file = folder === "." ? extra.path : `${folder}/${extra.path}`;
    planned.push({ file, absolute: resolve_inside_root(root, file), content: text, sha256: sha256_hex(text) });
  }
  return planned;
}

/**
 * Verifies the download and writes it where the plan says: the main file, and the extra files beside it. Every
 * file that differs on disk is confirmed before anything is written, so a refusal leaves the project as it was.
 * Extra files an earlier install wrote and the listing no longer has are removed while unedited. Returns the new
 * lockfile entry.
 */
export async function install_prompt(input: InstallInput): Promise<InstallResult> {
  const { root, details } = input;
  const planned = plan_files(input);

  const to_write: PlannedFile[] = [];
  for (const file of planned) {
    const existing_hash = await hash_file(file.absolute);
    if (existing_hash === file.sha256) continue;
    if (existing_hash !== null) await confirm_overwrite(input, file.file, existing_hash);
    to_write.push(file);
  }

  for (const file of to_write) {
    await mkdir(path.dirname(file.absolute), { recursive: true });
    await assert_real_path_inside(root, file.absolute);
    await writeFile(file.absolute, file.content, "utf8");
  }

  // Extra files of the earlier install that this version dropped: removed only while they are the CLI's own copy.
  const removed: string[] = [];
  const kept: string[] = [];
  const now_written = new Set(planned.map((file) => file.file));
  for (const locked of input.previous?.extra_files ?? []) {
    if (now_written.has(locked.path)) continue;
    const absolute = resolve_inside_root(root, locked.path);
    const existing_hash = await hash_file(absolute);
    if (existing_hash === null) continue;
    if (existing_hash !== locked.sha256) {
      kept.push(locked.path);
      continue;
    }
    await assert_real_path_inside(root, absolute);
    await unlink(absolute);
    removed.push(locked.path);
  }

  const [main, ...extras] = planned as [PlannedFile, ...PlannedFile[]];
  const entry: LockEntry = {
    version: details.version,
    sha256: main.sha256,
    path: main.file,
    kind: details.kind,
    tool: input.tool,
  };
  if (extras.length > 0) {
    entry.extra_files = extras.map((file): LockedFile => ({ path: file.file, sha256: file.sha256 }));
  }
  return { entry, wrote_file: to_write.length > 0, removed, kept };
}

/** Downloads a listing's extra files (none for a single file), one request each, in path order. */
export async function download_extra_files(
  context: CommandContext,
  slug: string,
  details: PromptDetails,
): Promise<{ path: string; content: string }[]> {
  const files: { path: string; content: string }[] = [];
  for (const extra of details.extraFiles) {
    files.push({ path: extra.path, content: await context.client.get_prompt_extra_file(slug, extra.path) });
  }
  return files;
}

/** Says which files an update removed (the listing dropped them) and which it kept because they were edited. */
export function report_stale_files(context: CommandContext, slug: string, result: InstallResult): void {
  if (result.removed.length > 0) context.log(`${slug}: removed ${result.removed.join(", ")} (no longer in it).`);
  if (result.kept.length > 0) {
    context.warn(
      `${slug}: kept ${result.kept.join(", ")}: no longer in it, but you edited them. Delete them if unused.`,
    );
  }
}
