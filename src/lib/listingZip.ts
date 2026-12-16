import { strToU8, zipSync } from "fflate";
import type { PromptKind } from "@/data/prompts";
import { entry_file_name } from "@/lib/listingFiles";

/** A listing to pack: its slug (the folder's name), how its main file is named, and every file's text. */
export interface ZipListing {
  slug: string;
  kind: PromptKind;
  fileName: string;
  content: string;
  extraFiles: { path: string; content: string }[];
}

/**
 * A multi-file listing as a .zip with one folder named after the slug: the main file (SKILL.md for a skill, the
 * file name otherwise) and the extra files at their paths below it. Unzipped into a skills folder it is ready to use.
 * Every entry is dated 1 January 1980, so the same files always give the same archive.
 */
export function build_listing_zip(listing: ZipListing): Uint8Array {
  const files: Record<string, Uint8Array> = {
    [`${listing.slug}/${entry_file_name(listing.kind, listing.fileName)}`]: strToU8(listing.content),
  };
  listing.extraFiles.forEach((file) => {
    files[`${listing.slug}/${file.path}`] = strToU8(file.content);
  });
  return zipSync(files, { level: 6, mtime: new Date("1980-01-01T00:00:00") });
}
