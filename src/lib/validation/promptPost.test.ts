import { describe, expect, it } from "vitest";
import { prompt_kinds } from "@/data/prompts";
import {
  check_coauthors,
  check_output_examples,
  check_picked_files,
  checkKind,
  MAX_COAUTHORS,
  prompt_revision_schema,
  promptPostSchema,
} from "@/lib/validation/promptPost";

describe("checkKind", () => {
  it.each(prompt_kinds)("accepts %s", (kind) => {
    expect(checkKind(kind)).toBeNull();
  });

  it.each(["", "instructions", "Skill", " agent"])("asks to choose a kind for %j", (value) => {
    expect(checkKind(value)).toEqual({ key: "chooseKind" });
  });
});

describe("promptPostSchema kind", () => {
  const valid_submission = {
    kind: "prompt",
    title: "Form UX",
    tagline: "Makes every form easier to fill in.",
    summary: "Rules for labels, inline guidance and focus on submit.",
    category: "ux-ui",
    meantFor: "React apps",
    highlights: "Inline guidance",
    usageSteps: "Drop it into your repo",
    file: new File(["# Form UX\n"], "form-ux.md"),
    extraFiles: [],
    outputExamples: [
      { path: "11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.png", caption: "" },
    ],
    coauthors: [],
  };

  it.each(prompt_kinds)("accepts the %s kind", (kind) => {
    expect(promptPostSchema.safeParse({ ...valid_submission, kind }).success).toBe(true);
  });

  it("rejects a missing or unknown kind with the chooseKind message", () => {
    for (const kind of ["", "instructions"]) {
      const result = promptPostSchema.safeParse({ ...valid_submission, kind });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([["kind", "chooseKind"]]);
    }
  });

  it("refuses tools or models from the author: the staff provide them", () => {
    expect(promptPostSchema.safeParse({ ...valid_submission, worksWith: ["Claude Code"] }).success).toBe(false);
    expect(promptPostSchema.safeParse({ ...valid_submission, testedModels: [] }).success).toBe(false);
  });
});

describe("check_picked_files", () => {
  const file = (path: string, size = 10) => ({ path, name: path.split("/").pop() ?? path, size });

  it("accepts a folder whose main file is at the top", () => {
    const picked = { files: [file("SKILL.md"), file("references/forms.md")], entry_path: "SKILL.md" };
    expect(check_picked_files(picked, "skill")).toBeNull();
  });

  it("asks for files, unless a revision keeps the previous ones", () => {
    expect(check_picked_files(null, "prompt")).toEqual({ key: "fileRequired" });
    expect(check_picked_files(null, "prompt", true)).toBeNull();
  });

  it("asks for a main file at the top of the folder", () => {
    expect(check_picked_files({ files: [file("refs/a.md")], entry_path: "refs/a.md" }, "prompt")).toEqual({
      key: "entryRequired",
    });
    expect(check_picked_files({ files: [file("a.md")], entry_path: null }, "prompt")).toEqual({
      key: "entryRequired",
    });
  });

  it("refuses an extra file named like a skill's SKILL.md", () => {
    const picked = { files: [file("main.md"), file("skill.md")], entry_path: "main.md" };
    expect(check_picked_files(picked, "skill")).toEqual({ key: "filePath" });
    expect(check_picked_files(picked, "prompt")).toBeNull();
  });

  it("names the limit when there are too many files or too much text", () => {
    const many = Array.from({ length: 21 }, (_, index) => file(`f${index}.md`));
    expect(check_picked_files({ files: [file("main.md"), ...many], entry_path: "main.md" }, "prompt")).toEqual({
      key: "filesTooMany",
      values: { max: 20 },
    });
    const big = [file("a.md", 200_000), file("b.md", 200_000), file("c.md", 200_000), file("d.md", 200_000)];
    expect(
      check_picked_files(
        { files: [file("main.md", 200_000), ...big, file("e.md", 100_000)], entry_path: "main.md" },
        "prompt",
      ),
    ).toEqual({ key: "filesTooLarge", values: { max: 1 } });
  });
});

describe("prompt_revision_schema files", () => {
  it("refuses extra files without a main file: picking files replaces them all", () => {
    const result = prompt_revision_schema.safeParse({
      kind: "prompt",
      title: "Form UX",
      tagline: "Makes every form easier to fill in.",
      summary: "Rules for labels, inline guidance and focus on submit.",
      category: "ux-ui",
      meantFor: "React apps",
      highlights: "Inline guidance",
      usageSteps: "Drop it into your repo",
      file: null,
      extraFiles: [{ path: "notes.md", file: new File(["x"], "notes.md") }],
      outputExamples: [
        { path: "11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.png", caption: "" },
      ],
      note: "",
    });
    expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([["file", "entryRequired"]]);
  });
});

describe("check_output_examples", () => {
  const png = { type: "image/png", size: 1024 };
  const stored = (path = "11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.png") => ({
    caption: "",
    path,
    file: null,
  });

  it("asks for at least one example", () => {
    expect(check_output_examples([])).toEqual({ key: "imagesRequired" });
  });

  it("accepts picked images and stored ones together", () => {
    expect(check_output_examples([{ caption: "A form", path: null, file: png }, stored()])).toBeNull();
  });

  it("accepts any number of examples", () => {
    expect(check_output_examples(Array.from({ length: 30 }, () => stored()))).toBeNull();
  });

  it("refuses other file types, big files and long captions", () => {
    expect(check_output_examples([{ caption: "", path: null, file: { type: "image/gif", size: 10 } }])).toEqual({
      key: "imageType",
    });
    expect(check_output_examples([{ caption: "", path: null, file: { type: "image/png", size: 0 } }])).toEqual({
      key: "imageType",
    });
    expect(
      check_output_examples([{ caption: "", path: null, file: { type: "image/png", size: 2 * 1024 * 1024 + 1 } }]),
    ).toEqual({ key: "imageTooLarge" });
    expect(check_output_examples([{ caption: "x".repeat(121), path: null, file: png }])).toEqual({
      key: "tooLong",
      values: { max: 120 },
    });
  });
});

describe("check_coauthors", () => {
  it("accepts none, or distinct well-formed usernames", () => {
    expect(check_coauthors([])).toBeNull();
    expect(check_coauthors(["ana", "@luis.dev"])).toBeNull();
  });

  it("refuses the same user twice, ignoring case and the @", () => {
    expect(check_coauthors(["ana", "@Ana"])).toEqual({ key: "coauthorInvalid" });
  });

  it("refuses malformed usernames", () => {
    expect(check_coauthors(["a"])).toEqual({ key: "coauthorInvalid" });
    expect(check_coauthors(["ana%"])).toEqual({ key: "coauthorInvalid" });
  });

  it("refuses more than the maximum", () => {
    const usernames = Array.from({ length: MAX_COAUTHORS + 1 }, (_, index) => `user${index}`);
    expect(check_coauthors(usernames)).toEqual({ key: "tooManyItems", values: { max: MAX_COAUTHORS } });
  });
});
