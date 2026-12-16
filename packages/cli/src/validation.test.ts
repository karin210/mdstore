import { describe, expect, it } from "vitest";
import { InvalidResponseError, parse_prompt_details } from "./validation.js";

const details = {
  slug: "forms",
  title: "Forms",
  tagline: "Rules",
  category: "frontend",
  kind: "skill",
  version: "1.2",
  priceUsd: 0,
  fileName: "forms.md",
  author: "@ana",
  sha256: "a".repeat(64),
  worksWith: [],
  lineCount: 3,
  context_tokens: 50,
};

describe("parse_prompt_details extra files", () => {
  it("reads none from a server that predates folders", () => {
    expect(parse_prompt_details(details).extraFiles).toEqual([]);
  });

  it("reads a folder's files by path", () => {
    const parsed = parse_prompt_details({
      ...details,
      extraFiles: [{ path: "references/forms.md", sha256: "b".repeat(64), lineCount: 4 }],
    });
    expect(parsed.extraFiles).toEqual([{ path: "references/forms.md", sha256: "b".repeat(64), lineCount: 4 }]);
  });

  it.each(["../escape.md", "/etc/x.md", "notes.txt", ".hidden.md", "a/b/c/d/e/f.md"])(
    "refuses the path %j, so nothing outside the folder is ever written",
    (path) => {
      expect(() =>
        parse_prompt_details({ ...details, extraFiles: [{ path, sha256: "b".repeat(64), lineCount: 1 }] }),
      ).toThrow(InvalidResponseError);
    },
  );

  it("refuses the same path twice, ignoring case", () => {
    const file = (path: string) => ({ path, sha256: "b".repeat(64), lineCount: 1 });
    expect(() => parse_prompt_details({ ...details, extraFiles: [file("a.md"), file("A.md")] })).toThrow(
      InvalidResponseError,
    );
  });
});
