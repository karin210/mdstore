import "server-only";
import { z } from "zod";
import { routing, type Locale } from "@/i18n/routing";
import {
  fits_listing,
  listing_from_segments,
  listing_segments,
  type ListingText,
  type ListingTranslations,
} from "@/lib/translations/listingTranslations";
import { from_translator_html, to_translator_html } from "@/lib/translations/translatorMarkup";

/**
 * Listing translations through Azure AI Translator (Text translation REST API v3.0), docs/translations.md.
 * The free tier (F0) covers 2 million characters a month; one listing is a few thousand.
 */

const DEFAULT_ENDPOINT = "https://api.cognitive.microsofttranslator.com/";
const API_VERSION = "3.0";
const REQUEST_TIMEOUT_MS = 20_000;

interface TranslatorSettings {
  key: string;
  region: string;
  /** Base URL ending in a slash; `translate` and `detect` are resolved against it. */
  endpoint: string;
}

function translator_settings(): TranslatorSettings | null {
  const key = process.env.AZURE_TRANSLATOR_KEY?.trim();
  const region = process.env.AZURE_TRANSLATOR_REGION?.trim();
  if (!key || !region) return null;
  const endpoint = process.env.AZURE_TRANSLATOR_ENDPOINT?.trim() || DEFAULT_ENDPOINT;
  return { key, region, endpoint: endpoint.endsWith("/") ? endpoint : `${endpoint}/` };
}

/** Translations need an Azure Translator key and region; without them the site shows every listing as written. */
export function translations_configured(): boolean {
  return translator_settings() !== null;
}

const DETECT_RESPONSE_SCHEMA = z.array(z.object({ language: z.string() }));

const TRANSLATE_RESPONSE_SCHEMA = z.array(
  z.object({ translations: z.array(z.object({ to: z.string(), text: z.string() })) }),
);

/** The service's own error text (`{ error: { code, message } }`), or the start of the body. Never the key. */
async function error_detail(response: Response): Promise<string> {
  const body = await response.text().catch(() => "");
  try {
    const { error } = JSON.parse(body) as { error?: { code?: unknown; message?: unknown } };
    if (error) return `${String(error.code)} ${String(error.message)}`;
  } catch {
    // Not JSON: fall through to the raw text.
  }
  return body.slice(0, 200);
}

/** POSTs `texts` to one of the service's methods and returns the parsed JSON. Throws on any error. */
async function call_translator(
  settings: TranslatorSettings,
  method: "detect" | "translate",
  params: [string, string][],
  texts: string[],
): Promise<unknown> {
  const url = new URL(method, settings.endpoint);
  url.searchParams.set("api-version", API_VERSION);
  for (const [name, value] of params) url.searchParams.append(name, value);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": settings.key,
      "Ocp-Apim-Subscription-Region": settings.region,
      "Content-Type": "application/json; charset=UTF-8",
    },
    body: JSON.stringify(texts.map((text) => ({ Text: text }))),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Azure Translator ${method} answered ${response.status}: ${await error_detail(response)}`);
  }
  return response.json();
}

function is_locale(value: string): value is Locale {
  return (routing.locales as readonly string[]).includes(value);
}

/**
 * The site language a listing is written in, detected from its title, tagline and summary together (one longer
 * sample detects better than many short items). Throws when it is none of the site's languages.
 */
async function detect_locale(settings: TranslatorSettings, text: ListingText): Promise<Locale> {
  const sample = [text.title, text.tagline, text.summary].join("\n");
  const [result] = DETECT_RESPONSE_SCHEMA.parse(await call_translator(settings, "detect", [], [sample]));
  const language = result?.language.split("-")[0] ?? "";
  if (!is_locale(language)) throw new Error(`Azure Translator detected "${language}", not a site language`);
  return language;
}

/**
 * The listing's translations into the site's other languages, or null when translations aren't set up. Detects the
 * source language, then translates every non-empty field in one request (empty captions stay empty). A translation
 * that doesn't fit the original (an empty field, a list with another number of items) is dropped, so that language
 * shows the original. Throws on API errors; callers log them.
 */
export async function translate_listing(text: ListingText): Promise<ListingTranslations | null> {
  const settings = translator_settings();
  if (!settings) return null;

  const source_locale = await detect_locale(settings, text);
  const targets = routing.locales.filter((locale) => locale !== source_locale);
  const segments = listing_segments(text);
  const filled = segments.flatMap((segment, index) => (segment.trim() === "" ? [] : [index]));

  const results =
    targets.length === 0 || filled.length === 0
      ? []
      : TRANSLATE_RESPONSE_SCHEMA.parse(
          await call_translator(
            settings,
            "translate",
            [
              ["from", source_locale],
              ["textType", "html"],
              ...targets.map((locale): [string, string] => ["to", locale]),
            ],
            filled.map((index) => to_translator_html(segments[index])),
          ),
        );
  if (results.length !== filled.length) throw new Error("Azure Translator returned another number of texts");

  const locales: ListingTranslations["locales"] = {};
  for (const locale of targets) {
    const translated = segments.map(() => "");
    filled.forEach((segment_index, result_index) => {
      const html = results[result_index].translations.find((translation) => translation.to === locale)?.text ?? "";
      translated[segment_index] = from_translator_html(html);
    });
    const listing = listing_from_segments(text, translated);
    if (fits_listing(text, listing)) locales[locale] = listing;
  }
  return { source_locale, locales };
}
