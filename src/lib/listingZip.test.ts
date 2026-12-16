import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { build_listing_zip } from "@/lib/listingZip";

describe("build_listing_zip", () => {
  it("packs a skill as <slug>/SKILL.md with its extra files below it", () => {
    const zip = build_listing_zip({
      slug: "forms-skill",
      kind: "skill",
      fileName: "forms-skill.md",
      content: "# Forms\n",
      extraFiles: [{ path: "references/fields.md", content: "Fields ✓\n" }],
    });
    const files = unzipSync(zip);
    expect(Object.keys(files).sort()).toEqual(["forms-skill/SKILL.md", "forms-skill/references/fields.md"]);
    expect(strFromU8(files["forms-skill/references/fields.md"])).toBe("Fields ✓\n");
  });

  it("keeps a prompt's own file name", () => {
    const zip = build_listing_zip({
      slug: "review",
      kind: "prompt",
      fileName: "review.md",
      content: "Review this.\n",
      extraFiles: [{ path: "notes.md", content: "Notes\n" }],
    });
    expect(Object.keys(unzipSync(zip)).sort()).toEqual(["review/notes.md", "review/review.md"]);
  });

  it("gives the same archive for the same files", () => {
    const listing = { slug: "a", kind: "agent" as const, fileName: "a.md", content: "A\n", extraFiles: [] };
    expect(build_listing_zip(listing)).toEqual(build_listing_zip(listing));
  });
});
