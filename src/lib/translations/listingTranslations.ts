import { z } from "zod";
import { routing, type Locale } from "@/i18n/routing";

/**
 * Machine translations of a posted listing's text (docs/translations.md). The `translations` column of
 * posted_prompts and prompt_revisions holds one ListingTranslations; '{}' means not translated yet.
 */

/**
 * The text of a listing that is translated: what the author wrote on the form. Never the .md file, and never
 * "Meant for": it lists technologies, which stay as the author or the reviewer wrote them.
 */
export interface ListingText {
  title: string;
  tagline: string;
  summary: string;
  highlights: string[];
  usage_steps: string[];
  /** The screenshots' captions, in the order of output_examples; an empty caption stays empty. */
  captions: string[];
}

export interface ListingTranslations {
  /** The language the author wrote the listing in. */
  source_locale: Locale;
  /** The listing in each other site language. A missing language shows the original. */
  locales: Partial<Record<Locale, ListingText>>;
}

export const LOCALE_SCHEMA = z.enum(routing.locales);

export const LISTING_TEXT_SCHEMA = z.object({
  title: z.string(),
  tagline: z.string(),
  summary: z.string(),
  highlights: z.array(z.string()),
  usage_steps: z.array(z.string()),
  captions: z.array(z.string()),
});

const LISTING_TRANSLATIONS_SCHEMA = z.object({
  source_locale: LOCALE_SCHEMA,
  locales: z.record(z.string(), LISTING_TEXT_SCHEMA),
});

/** A stored value as ListingTranslations, or null when it is empty ('{}') or not in that shape. */
export function read_listing_translations(value: unknown): ListingTranslations | null {
  const parsed = LISTING_TRANSLATIONS_SCHEMA.safeParse(value);
  if (!parsed.success) return null;
  const locales: Partial<Record<Locale, ListingText>> = {};
  for (const locale of routing.locales) {
    const text = parsed.data.locales[locale];
    if (text && locale !== parsed.data.source_locale) locales[locale] = text;
  }
  return { source_locale: parsed.data.source_locale, locales };
}

/** What a reader in `locale` sees instead of the original: the translation and where it came from. */
export interface PickedTranslation {
  text: ListingText;
  source_locale: Locale;
}

/** The translation for `locale`, or null when the listing is already in that language or has none for it. */
export function pick_listing_translation(value: unknown, locale: Locale): PickedTranslation | null {
  const translations = read_listing_translations(value);
  if (!translations || translations.source_locale === locale) return null;
  const text = translations.locales[locale];
  return text ? { text, source_locale: translations.source_locale } : null;
}

/** A listing's fields as one flat list, in a fixed order: what a translation request sends. */
export function listing_segments(text: ListingText): string[] {
  return [text.title, text.tagline, text.summary, ...text.highlights, ...text.usage_steps, ...text.captions];
}

/** The flat list of `listing_segments(source)`, translated, put back into the shape of `source`. */
export function listing_from_segments(source: ListingText, segments: string[]): ListingText {
  let index = 3;
  const take = (items: string[]) => {
    const taken = segments.slice(index, index + items.length);
    index += items.length;
    return taken;
  };
  return {
    title: segments[0] ?? "",
    tagline: segments[1] ?? "",
    summary: segments[2] ?? "",
    highlights: take(source.highlights),
    usage_steps: take(source.usage_steps),
    captions: take(source.captions),
  };
}

function same_shape(source: string[], translated: string[]): boolean {
  return (
    source.length === translated.length &&
    source.every((item, index) => (item.trim() === "") === (translated[index].trim() === ""))
  );
}

/**
 * Whether a translation can stand in for the original: every text filled in and every list with the same number
 * of items (empty where the original is empty, like a missing caption), so the page never loses or shifts an item.
 */
export function fits_listing(source: ListingText, translated: ListingText): boolean {
  const texts_filled = [translated.title, translated.tagline, translated.summary].every((text) => text.trim() !== "");
  return (
    texts_filled &&
    same_shape(source.highlights, translated.highlights) &&
    same_shape(source.usage_steps, translated.usage_steps) &&
    same_shape(source.captions, translated.captions)
  );
}
