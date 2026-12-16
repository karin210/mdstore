import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  empty_lockfile,
  lockfile_name,
  LockfileError,
  parse_lockfile,
  read_lockfile,
  serialize_lockfile,
  write_lockfile,
  type Lockfile,
} from "./lockfile.js";

const hash = "a".repeat(64);

const sample: Lockfile = {
  version: 1,
  prompts: {
    modals: { version: "3.1", sha256: hash, path: ".claude/agents/modals.md", kind: "agent", tool: "claude" },
    global: { version: "1", sha256: hash, path: ".claude/skills/global/SKILL.md", kind: "skill", tool: "claude" },
  },
};

describe("serialize_lockfile / parse_lockfile", () => {
  it("round-trips, with slugs sorted and a final newline", () => {
    const text = serialize_lockfile(sample);
    expect(text.endsWith("}\n")).toBe(true);
    expect(text.indexOf('"global"')).toBeLessThan(text.indexOf('"modals"'));
    expect(parse_lockfile(text)).toEqual(sample);
  });

  it.each([
    ["not JSON", "{"],
    ["another format version", JSON.stringify({ version: 2, prompts: {} })],
    ["no prompts object", JSON.stringify({ version: 1 })],
    ["a bad slug", JSON.stringify({ version: 1, prompts: { "../x": sample.prompts.global } })],
    ["a bad hash", JSON.stringify({ version: 1, prompts: { a: { ...sample.prompts.global, sha256: "nope" } } })],
    ["a bad version", JSON.stringify({ version: 1, prompts: { a: { ...sample.prompts.global, version: "v3.1" } } })],
    [
      "an unknown kind",
      JSON.stringify({ version: 1, prompts: { a: { ...sample.prompts.global, kind: "instructions" } } }),
    ],
    ["an unknown tool", JSON.stringify({ version: 1, prompts: { a: { ...sample.prompts.global, tool: "vim" } } })],
    ["a path outside", JSON.stringify({ version: 1, prompts: { a: { ...sample.prompts.global, path: "../a.md" } } })],
    ["an absolute path", JSON.stringify({ version: 1, prompts: { a: { ...sample.prompts.global, path: "/etc/a" } } })],
  ])("rejects %s", (_label, text) => {
    expect(() => parse_lockfile(text)).toThrow(LockfileError);
  });

  it("reads a whole-number version from an older lockfile as text", () => {
    const text = JSON.stringify({ version: 1, prompts: { global: { ...sample.prompts.global, version: 2 } } });
    expect(parse_lockfile(text).prompts.global?.version).toBe("2");
  });
});

describe("lockfile extra files", () => {
  const entry = {
    version: "1",
    sha256: "a".repeat(64),
    path: ".claude/skills/forms/SKILL.md",
    kind: "skill" as const,
    tool: "claude" as const,
  };

  it("round-trips a folder's extra files, sorted by path", () => {
    const lock = {
      version: 1 as const,
      prompts: {
        forms: {
          ...entry,
          extra_files: [
            { path: ".claude/skills/forms/z.md", sha256: "c".repeat(64) },
            { path: ".claude/skills/forms/references/a.md", sha256: "b".repeat(64) },
          ],
        },
      },
    };
    const parsed = parse_lockfile(serialize_lockfile(lock));
    expect(parsed.prompts.forms?.extra_files?.map((file) => file.path)).toEqual([
      ".claude/skills/forms/references/a.md",
      ".claude/skills/forms/z.md",
    ]);
  });

  it("writes a single file's entry exactly as before", () => {
    expect(serialize_lockfile({ version: 1, prompts: { forms: entry } })).not.toContain("extra_files");
  });

  it("refuses an extra file outside the project", () => {
    const text = JSON.stringify({
      version: 1,
      prompts: { forms: { ...entry, extra_files: [{ path: "../escape.md", sha256: "b".repeat(64) }] } },
    });
    expect(() => parse_lockfile(text)).toThrow(/outside the project/);
  });
});

describe("read_lockfile / write_lockfile", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "mdstore-lock-"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("reads an empty lockfile when there is none", async () => {
    expect(await read_lockfile(root)).toEqual(empty_lockfile());
  });

  it("writes mdstore.lock.json at the root and reads it back", async () => {
    await write_lockfile(root, sample);
    expect(JSON.parse(readFileSync(path.join(root, lockfile_name), "utf8")).version).toBe(1);
    expect(await read_lockfile(root)).toEqual(sample);
  });

  it("reports a corrupt lockfile instead of starting over", async () => {
    writeFileSync(path.join(root, lockfile_name), "not json");
    await expect(read_lockfile(root)).rejects.toThrow(LockfileError);
  });
});
