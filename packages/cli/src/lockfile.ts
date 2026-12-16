import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { is_kind, is_tool, type Kind, type Tool } from "./kinds.js";
import { resolve_inside_root } from "./paths.js";
import { is_sha256, is_valid_slug } from "./validation.js";
import { read_version } from "./version.js";

/**
 * mdstore.lock.json at the project root: what `add` installed, so `list`, `outdated` and `update`
 * work without asking the API what's on disk. Commit it, like any lockfile.
 */
export const lockfile_name = "mdstore.lock.json";

/** A file the CLI wrote besides the main one: where, and its SHA-256 as written. */
export interface LockedFile {
  /** Project-relative path, with `/` separators. */
  path: string;
  sha256: string;
}

export interface LockEntry {
  /** The installed version, e.g. "3.1"; lockfiles written before versions were text hold a whole number. */
  version: string;
  /** SHA-256 of the file as written to `path`, to notice local edits before an update. */
  sha256: string;
  /** Project-relative path of the installed file, with `/` separators. */
  path: string;
  kind: Kind;
  tool: Tool;
  /** The listing's other files, written beside the main one; absent for a single file. */
  extra_files?: LockedFile[];
}

export interface Lockfile {
  version: 1;
  prompts: Record<string, LockEntry>;
}

export class LockfileError extends Error {}

export function empty_lockfile(): Lockfile {
  return { version: 1, prompts: {} };
}

function is_safe_relative(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    resolve_inside_root(path.resolve("/project"), value);
    return true;
  } catch {
    return false;
  }
}

function parse_entry(slug: string, value: unknown): LockEntry {
  const fail = (reason: string): never => {
    throw new LockfileError(`${lockfile_name}: "${slug}" ${reason}.`);
  };
  if (typeof value !== "object" || value === null) return fail("is not an object");
  const entry = value as Record<string, unknown>;
  const version = read_version(entry.version);
  if (version === null) fail("has an invalid version");
  if (!is_sha256(entry.sha256)) fail("has an invalid sha256");
  if (!is_safe_relative(entry.path)) fail("has a path outside the project");
  if (!is_kind(entry.kind)) fail("has an unknown kind");
  if (!is_tool(entry.tool)) fail("has an unknown tool");

  const parsed: LockEntry = {
    version: version as string,
    sha256: entry.sha256 as string,
    path: entry.path as string,
    kind: entry.kind as Kind,
    tool: entry.tool as Tool,
  };
  if (entry.extra_files !== undefined) {
    if (!Array.isArray(entry.extra_files)) fail("has an invalid list of extra files");
    parsed.extra_files = (entry.extra_files as unknown[]).map((item) => {
      const file = (typeof item === "object" && item !== null ? item : {}) as Record<string, unknown>;
      if (!is_safe_relative(file.path)) fail("has an extra file outside the project");
      if (!is_sha256(file.sha256)) fail("has an extra file with an invalid sha256");
      return { path: file.path as string, sha256: file.sha256 as string };
    });
  }
  return parsed;
}

/** Parses and checks a lockfile's text; throws LockfileError with what is wrong. */
export function parse_lockfile(text: string): Lockfile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new LockfileError(`${lockfile_name} is not valid JSON.`);
  }
  if (typeof data !== "object" || data === null) throw new LockfileError(`${lockfile_name} is not an object.`);
  const { version, prompts } = data as Record<string, unknown>;
  if (version !== 1) throw new LockfileError(`${lockfile_name} has version ${String(version)}; this CLI reads 1.`);
  if (typeof prompts !== "object" || prompts === null || Array.isArray(prompts)) {
    throw new LockfileError(`${lockfile_name} has no "prompts" object.`);
  }

  const lock = empty_lockfile();
  for (const [slug, entry] of Object.entries(prompts)) {
    if (!is_valid_slug(slug)) throw new LockfileError(`${lockfile_name}: "${slug}" is not a valid prompt name.`);
    lock.prompts[slug] = parse_entry(slug, entry);
  }
  return lock;
}

/** Stable output (slugs and keys sorted, two-space indent, final newline) so diffs stay small. */
export function serialize_lockfile(lock: Lockfile): string {
  const prompts: Record<string, LockEntry> = {};
  for (const slug of Object.keys(lock.prompts).sort()) {
    const entry = lock.prompts[slug] as LockEntry;
    const sorted: LockEntry = {
      // Only folders have it, so a single file's entry stays as it always was.
      ...(entry.extra_files && entry.extra_files.length > 0
        ? {
            extra_files: [...entry.extra_files]
              .sort((first, second) => (first.path < second.path ? -1 : first.path > second.path ? 1 : 0))
              .map((file) => ({ path: file.path, sha256: file.sha256 })),
          }
        : {}),
      kind: entry.kind,
      path: entry.path,
      sha256: entry.sha256,
      tool: entry.tool,
      version: entry.version,
    };
    prompts[slug] = sorted;
  }
  return `${JSON.stringify({ version: 1, prompts }, null, 2)}\n`;
}

/** The project's lockfile, or an empty one when it doesn't exist yet. */
export async function read_lockfile(root: string): Promise<Lockfile> {
  try {
    return parse_lockfile(await readFile(path.join(root, lockfile_name), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return empty_lockfile();
    throw error;
  }
}

export async function write_lockfile(root: string, lock: Lockfile): Promise<void> {
  await writeFile(path.join(root, lockfile_name), serialize_lockfile(lock), "utf8");
}
