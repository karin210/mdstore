import type { PromptListing } from "@/data/prompts";
import type { ListingExtraFile } from "@/lib/listingFiles";
import type { Locale } from "@/i18n/routing";
import type { PromptRating } from "@/lib/rating";
import type { TestSummary } from "@/lib/testRuns/testRuns";

/**
 * Everything /prompts/[slug] shows about one prompt, whatever its source: a catalogue listing
 * (src/data/prompts.ts + the message catalogue) or a prompt a user posted (Supabase).
 */
export interface PromptView extends Omit<PromptListing, "slug"> {
  slug: string;
  title: string;
  tagline: string;
  summary: string;
  highlights: string[];
  meantFor: string[];
  usageSteps: string[];
  /** The whole file, for free prompts only; null for paid ones so it never reaches the page. */
  fullMarkdown: string | null;
  /**
   * Set only when a posted prompt is shown to its author or an admin before it is public
   * ("pending", "rejected" or "withdrawn"); the page then says so. Never set on a publicly readable prompt.
   */
  reviewStatus?: "pending" | "rejected" | "withdrawn";
  /** True for prompts posted by users (they have a review page); false for the curated catalogue. */
  isPosted?: boolean;
  /**
   * Whether the prompt shows the reviewed badge: an admin approved it (`true`), it was published without review
   * (`false`: no badge, and the test sections are hidden), or it is not public yet (`undefined`). Catalogue
   * listings and the upload preview leave it unset.
   */
  is_reviewed?: boolean;
  /** Readers' stars; only posted prompts can be rated, so catalogue listings have none. */
  rating?: PromptRating;
  /**
   * What the staff measured when testing the live revision (see src/lib/testRuns/testRuns.ts); null when no run
   * counts yet. Catalogue listings and the upload preview have none.
   */
  test_summary?: TestSummary | null;
  /**
   * Set when the listing's text is a machine translation: the language the author wrote it in (see
   * src/lib/translations). The page says so and links to the original. Never set on catalogue listings.
   */
  translated_from?: Locale;
  /**
   * True when `fullMarkdown` (and the length, context and excerpt measured from it) is a reviewer's translation of
   * the file into the reader's language rather than the original. Never set on catalogue listings.
   */
  file_translated?: boolean;
  /**
   * The files beside the main one, when the listing is a folder (src/lib/listingFiles.ts); empty or unset for a single
   * file. Paid listings carry their paths and lengths only (content null).
   */
  extraFiles?: ListingExtraFile[];
}

/**
 * What the listing block (PromptListing) shows. The page around it keeps the rest: the review notice, the
 * posted flag and the category id (the listing takes its label, already translated).
 */
export type PromptListingView = Omit<PromptView, "category" | "reviewStatus" | "isPosted" | "version"> & {
  /** The published version (e.g. "3.1"); null while the listing isn't public: a pending post, the upload preview. */
  version: string | null;
};

/**
 * The parts of a listing the upload preview leaves blank (keeping their space) while the author hasn't filled
 * them in. `file` covers everything measured from the file: its name, length, context and excerpt.
 */
export type ListingEmptyField =
  "file" | "category" | "title" | "tagline" | "summary" | "meantFor" | "highlights" | "usageSteps";
