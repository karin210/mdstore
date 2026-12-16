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

/**
 * Translations of a listing's extra files (src/lib/listingFiles.ts), added by hand like the main file's. The
 * `extra_file_translations` column holds { "<locale>": { "<path>": "<the whole file>" } }; '{}' means none.
 */
export type ExtraFileTranslations = Partial<Record<Locale, Record<string, string>>>;

/** A stored value as ExtraFileTranslations: site languages only, each file a non-blank text; the rest is ignored. */
export function read_extra_file_translations(value: unknown): ExtraFileTranslations {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const stored = value as Record<string, unknown>;
  const translations: ExtraFileTranslations = {};
  for (const locale of routing.locales) {
    const files = stored[locale];
    if (typeof files !== "object" || files === null || Array.isArray(files)) continue;
    const texts = Object.entries(files as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim() !== "",
    );
    if (texts.length > 0) translations[locale] = Object.fromEntries(texts);
  }
  return translations;
}

/** The extra file at `path` for a reader in `locale`: its translation when there is one, otherwise null. */
export function pick_extra_file_translation(value: unknown, locale: Locale, path: string): string | null {
  return read_extra_file_translations(value)[locale]?.[path] ?? null;
}

/** The saved translations of the extra file at `path`, by language, in the shape a single file's take. */
export function extra_file_translations_of(value: unknown, path: string): FileTranslations {
  const translations: FileTranslations = {};
  for (const [locale, files] of Object.entries(read_extra_file_translations(value)) as [
    Locale,
    Record<string, string>,
  ][]) {
    if (files[path] !== undefined) translations[locale] = files[path];
  }
  return translations;
}
