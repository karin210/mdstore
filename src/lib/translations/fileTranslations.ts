import { routing, type Locale } from "@/i18n/routing";

/**
 * Translations of a listing's .md file that a reviewer added by hand (docs/translations.md, "The file"). The
 * `file_translations` column of posted_prompts and prompt_revisions holds { "<locale>": "<the whole file>" };
 * '{}' means none, and every language shows the original.
 */
export type FileTranslations = Partial<Record<Locale, string>>;

/** A stored value as FileTranslations: site languages only, each a non-blank text; anything else is ignored. */
export function read_file_translations(value: unknown): FileTranslations {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const stored = value as Record<string, unknown>;
  const translations: FileTranslations = {};
  for (const locale of routing.locales) {
    const content = stored[locale];
    if (typeof content === "string" && content.trim() !== "") translations[locale] = content;
  }
  return translations;
}

/** The file a reader in `locale` gets: the translation into it when there is one, otherwise null (the original). */
export function pick_file_translation(value: unknown, locale: Locale): string | null {
  return read_file_translations(value)[locale] ?? null;
}
