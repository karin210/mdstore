import { describe, expect, it } from "vitest";
import { default_entry_path, read_picked_files } from "@/lib/forms/pickedFiles";

const in_folder = (path: string) => ({ name: path.split("/").pop() ?? path, webkitRelativePath: `my-skill/${path}` });

describe("read_picked_files", () => {
  it("keeps a folder's Markdown files by their path in it, and starts with SKILL.md as the main file", () => {
    const { files, skipped } = read_picked_files(
      [in_folder("SKILL.md"), in_folder("references/forms.md"), in_folder("scripts/run.sh"), in_folder("notes.md")],
      "skill",
    );
    expect(files.items.map((item) => item.path)).toEqual(["SKILL.md", "notes.md", "references/forms.md"]);
    expect(files.entry_path).toBe("SKILL.md");
    expect(skipped).toEqual(["scripts/run.sh"]);
  });

  it("leaves out hidden files and node_modules", () => {
    const { files, skipped } = read_picked_files(
      [in_folder("a.md"), in_folder(".git/HEAD.md"), in_folder("node_modules/x/readme.md"), in_folder(".notes.md")],
      "prompt",
    );
    expect(files.items.map((item) => item.path)).toEqual(["a.md"]);
    expect(skipped).toHaveLength(3);
  });

  it("puts files picked one by one at the top, by name", () => {
    const { files } = read_picked_files([{ name: "b.md" }, { name: "a.md", webkitRelativePath: "" }], "prompt");
    expect(files.items.map((item) => item.path)).toEqual(["a.md", "b.md"]);
    expect(files.entry_path).toBe("a.md");
  });
});

describe("default_entry_path", () => {
  it("is the only file at the top", () => {
    expect(default_entry_path([{ path: "prompt.md" }, { path: "refs/a.md" }], "prompt")).toBe("prompt.md");
  });

  it("prefers SKILL.md among several files at the top", () => {
    expect(default_entry_path([{ path: "README.md" }, { path: "SKILL.md" }], "prompt")).toBe("SKILL.md");
  });

  it("is null when every file is in a subfolder", () => {
    expect(default_entry_path([{ path: "refs/a.md" }], "skill")).toBeNull();
  });
});
