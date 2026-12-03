import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import { findPromptBySlug, isFree, type PromptListing } from "@/data/prompts";
import { messageList } from "@/i18n/messages";
import type { Locale } from "@/i18n/routing";
import { readPromptMarkdown } from "@/lib/promptFiles";
import type { PromptView } from "@/lib/promptView";
import { getPostedPrompt, type FileChoice } from "@/server/prompts/postedPrompts";

/** A catalogue listing with its copy from the message catalogue (current locale unless given). */
async function getCataloguePromptView(listing: PromptListing, locale?: Locale): Promise<PromptView> {
  const namespace = `prompts.listings.${listing.slug}` as const;
  const t = locale ? await getTranslations({ locale, namespace }) : await getTranslations(namespace);
  // Only free files are read: a paid file's content must never reach the page's HTML.
  const fullMarkdown = isFree(listing) ? await readPromptMarkdown(listing.fileName) : null;

  return {
    ...listing,
    title: t("title"),
    tagline: t("tagline"),
    summary: t("summary"),
    highlights: messageList(t.raw("highlights")),
    meantFor: messageList(t.raw("meantFor")),
    usageSteps: messageList(t.raw("usageSteps")),
    fullMarkdown: fullMarkdown,
  };
}

/**
 * The prompt shown at /prompts/[slug] (in the current locale unless given): a catalogue listing first, then a
 * posted prompt, translated when it was written in another language; null if neither. A posted prompt's file is
 * the reviewer's translation into that locale when there is one, unless `file_choice` is "original" (the API).
 */
export async function getPromptView(
  slug: string,
  locale?: Locale,
  file_choice: FileChoice = "reader",
): Promise<PromptView | null> {
  const listing = findPromptBySlug(slug);
  if (listing) return getCataloguePromptView(listing, locale);
  return getPostedPrompt(slug, locale ?? (await getLocale()), file_choice);
}
