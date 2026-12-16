import { describe, expect, it } from "vitest";
import {
  LISTING_TRANSFER_FORMAT,
  LISTING_TRANSFER_VERSION,
  list_file_translations,
  listing_import_schema,
  to_post_submission,
} from "@/lib/listingTransfer";
import { promptPostSchema } from "@/lib/validation/promptPost";

const USER_ID = "11111111-2222-4333-8444-555555555555";
const IMAGE_ID = "66666666-7777-4888-9999-aaaaaaaaaaaa";

/** An export as the script sends it back: the export's own fields included, which the import ignores. */
const exported = {
  format: LISTING_TRANSFER_FORMAT,
  format_version: LISTING_TRANSFER_VERSION,
  slug: "form-polish",
  status: "published",
  revision: 2,
  owner: "karin",
  kind: "skill",
  category: "backend",
  title: "Form polish",
  tagline: "Tidies up one form at a time",
  summary: "Reworks the labels, guidance and errors of a single form.",
  meant_for: ["React", "Vue"],
  highlights: ["Inline guidance", "Focus on the first wrong field"],
  usage_steps: ["Drop it in", "Ask for one form"],
  file_name: "form-polish.md",
  content: "# Form polish\n\nDo the thing.\n",
  extra_files: [{ path: "references/rules.md", content: "# Rules\n" }],
  output_examples: [{ path: `${USER_ID}/${IMAGE_ID}.png`, caption: "Before and after" }],
  coauthors: ["ana"],
  file_translations: { es: "# Pulir formularios\n" },
  extra_file_translations: { es: { "references/rules.md": "# Reglas\n", "blank.md": "  " } },
  publish: true,
};

describe("listing_import_schema", () => {
  it("accepts an export sent back with `publish`, ignoring the export's own fields", () => {
    const parsed = listing_import_schema.parse(exported);
    expect(parsed).not.toHaveProperty("slug");
    expect(parsed).not.toHaveProperty("owner");
    expect(parsed.publish).toBe(true);
  });

  it("refuses another format or a missing `publish`", () => {
    expect(listing_import_schema.safeParse({ ...exported, format: "other" }).success).toBe(false);
    expect(listing_import_schema.safeParse({ ...exported, publish: undefined }).success).toBe(false);
  });

  it("defaults the optional parts to empty", () => {
    const parsed = listing_import_schema.parse({
      ...exported,
      coauthors: undefined,
      file_translations: undefined,
      extra_file_translations: undefined,
    });
    expect(parsed.coauthors).toEqual([]);
    expect(parsed.file_translations).toEqual({});
    expect(parsed.extra_file_translations).toEqual({});
  });
});

describe("to_post_submission", () => {
  it("gives what the upload form sends, so the form's rules accept a valid listing", () => {
    const result = promptPostSchema.safeParse(to_post_submission(listing_import_schema.parse(exported)));
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.meantFor).toEqual(["React", "Vue"]);
    expect(result.data.file.name).toBe("form-polish.md");
    expect(result.data.extraFiles.map((file) => [file.path, file.file.name])).toEqual([
      ["references/rules.md", "rules.md"],
    ]);
    expect(result.data.coauthors).toEqual(["ana"]);
  });

  it("keeps a list item on one line", () => {
    const submission = to_post_submission(
      listing_import_schema.parse({ ...exported, highlights: ["One\nitem", "Two"] }),
    );
    expect(submission.highlights).toBe("One item\nTwo");
  });

  it("lets the form's rules refuse what the form would refuse", () => {
    const listing = listing_import_schema.parse({ ...exported, category: "cooking", output_examples: [] });
    const result = promptPostSchema.safeParse(to_post_submission(listing));
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues.map((issue) => issue.path[0])).toEqual(
      expect.arrayContaining(["category", "outputExamples"]),
    );
  });
});

describe("list_file_translations", () => {
  it("lists the main file's and the extra files' translations, skipping blank ones", () => {
    expect(list_file_translations(listing_import_schema.parse(exported))).toEqual([
      { locale: "es", path: null, content: "# Pulir formularios\n" },
      { locale: "es", path: "references/rules.md", content: "# Reglas\n" },
    ]);
  });
});
