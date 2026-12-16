import { z } from "zod";
import type { PromptCategory, PromptKind } from "@/data/prompts";
import { MAX_EXTRA_FILES } from "@/lib/listingFiles";

/**
 * Copying a listing from one environment to another (dev to production): the staff endpoints under
 * /api/v1/staff/listings and the export-listing / import-listing scripts in scripts/staff. The export sends
 * one revision of a post in this shape; the script saves it as a bundle folder (listing.json, files/, screenshots/)
 * and the import sends the same fields back, with the screenshots already uploaded to the importer's folder.
 */
export const LISTING_TRANSFER_FORMAT = "mdstore-listing";
export const LISTING_TRANSFER_VERSION = 1;

/** A listing's text in another language, by locale (file_translations) or by locale and path (extra files). */
type FileTranslationsByLocale = Record<string, string>;
type ExtraFileTranslationsByLocale = Record<string, Record<string, string>>;

/** What GET /api/v1/staff/listings/[slug] returns: everything the upload form asks for, and the reviewers' file translations. */
export interface ExportedListing {
  format: typeof LISTING_TRANSFER_FORMAT;
  format_version: typeof LISTING_TRANSFER_VERSION;
  /** Where it came from, for the record; the import picks a new slug from the title. */
  slug: string;
  status: string;
  revision: number;
  /** The owner's username in the source environment, for the record; the importer becomes the owner. */
  owner: string | null;
  kind: PromptKind;
  category: PromptCategory;
  title: string;
  tagline: string;
  summary: string;
  meant_for: string[];
  highlights: string[];
  usage_steps: string[];
  file_name: string;
  content: string;
  extra_files: { path: string; content: string }[];
  /** `url`: where the script downloads the image (the bucket is public); null while Supabase isn't configured. */
  output_examples: { path: string; url: string | null; caption: string }[];
  coauthors: string[];
  file_translations: FileTranslationsByLocale;
  extra_file_translations: ExtraFileTranslationsByLocale;
}

const text = z.string().max(5000);
const lines = z.array(text).max(50);

/**
 * What POST /api/v1/staff/listings accepts: the export's fields (anything else in it, such as `slug` or `owner`, is
 * ignored), screenshots as paths in the importer's own Storage folder, and `publish`: true posts it live at once,
 * false sends it for review. The listing's own rules (lengths, categories, files) are promptPostSchema's.
 */
export const listing_import_schema = z.object({
  format: z.literal(LISTING_TRANSFER_FORMAT),
  format_version: z.literal(LISTING_TRANSFER_VERSION),
  kind: text,
  category: text,
  title: text,
  tagline: text,
  summary: text,
  meant_for: lines,
  highlights: lines,
  usage_steps: lines,
  file_name: z.string().max(200),
  content: z.string(),
  extra_files: z.array(z.object({ path: z.string().max(200), content: z.string() })).max(MAX_EXTRA_FILES + 1),
  output_examples: z.array(z.object({ path: z.string().max(200), caption: text })).max(100),
  coauthors: z.array(z.string().max(100)).max(50).default([]),
  file_translations: z.record(z.string(), z.string()).default({}),
  extra_file_translations: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  publish: z.boolean(),
});

export type ListingImport = z.output<typeof listing_import_schema>;

/** The last part of a path: an extra file's own name, which the upload rules check like a picked file's. */
function base_name(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/**
 * An import as the submission the upload form would send (the input promptPostSchema parses): list fields as one
 * item per line, and the files as File objects, so the same rules and the same insert apply.
 */
export function to_post_submission(listing: ListingImport): Record<string, unknown> {
  const as_lines = (items: string[]) => items.map((item) => item.replace(/\s+/g, " ")).join("\n");
  return {
    kind: listing.kind,
    title: listing.title,
    tagline: listing.tagline,
    summary: listing.summary,
    category: listing.category,
    meantFor: as_lines(listing.meant_for),
    highlights: as_lines(listing.highlights),
    usageSteps: as_lines(listing.usage_steps),
    file: new File([listing.content], listing.file_name, { type: "text/markdown" }),
    extraFiles: listing.extra_files.map((file) => ({
      path: file.path,
      file: new File([file.content], base_name(file.path), { type: "text/markdown" }),
    })),
    outputExamples: listing.output_examples,
    coauthors: listing.coauthors,
  };
}

/** The file translations to save on the new post's first revision, one save_file_translation call each. */
export function list_file_translations(
  listing: Pick<ListingImport, "file_translations" | "extra_file_translations">,
): { locale: string; path: string | null; content: string }[] {
  const main = Object.entries(listing.file_translations).map(([locale, content]) => ({ locale, path: null, content }));
  const extras = Object.entries(listing.extra_file_translations).flatMap(([locale, files]) =>
    Object.entries(files).map(([path, content]) => ({ locale, path, content })),
  );
  return [...main, ...extras].filter((translation) => translation.content.trim() !== "");
}
