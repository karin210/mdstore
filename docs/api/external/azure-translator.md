# External Integration: Azure AI Translator

## Purpose & Feature

Machine-translates approved listing metadata (`title`, `tagline`, `summary`, `highlights`, `usage_steps`, and screenshot `captions`) into the site's other languages so authors write listings once. Never translates `.md` prompt files or `meant_for` technologies.

## Base URL & API Version

- **Base URL:** `AZURE_TRANSLATOR_ENDPOINT` (optional; defaults to `https://api.cognitive.microsofttranslator.com/`).
- **API Version:** `3.0` (`api-version=3.0`).
- **Source:** [`src/server/translations/translateListing.ts`](../../src/server/translations/translateListing.ts) (plain `fetch`, 20-second `AbortSignal.timeout`, `cache: "no-store"`).

## Credential Environment Variable Names

Server-only (never `NEXT_PUBLIC_`):

- `AZURE_TRANSLATOR_KEY` (sent as `Ocp-Apim-Subscription-Key`)
- `AZURE_TRANSLATOR_REGION` (sent as `Ocp-Apim-Subscription-Region`, e.g., `westus2`, `southcentralus`)
- `AZURE_TRANSLATOR_ENDPOINT` (optional base URL)

## Endpoints & Response Fields Relied On

1. `POST /detect?api-version=3.0`:
   - Sends `[title, tagline, summary].join("\n")` as `[{ Text }]`.
   - Reads `[0].language` (base subtag compared against `routing.locales`).
2. `POST /translate?api-version=3.0&from=<source>&textType=html&to=<target>...`:
   - Sends non-empty segments wrapped via `to_translator_html` (`class="notranslate"` preserves inline code, URLs, `@usernames`, and filenames).
   - Reads `[i].translations[].{ to, text }`, unwraps via `from_translator_html`, and validates structure with `fits_listing`.

## Fallback on Failure

- When `AZURE_TRANSLATOR_KEY` or `AZURE_TRANSLATOR_REGION` is unset, `translations_configured()` returns `false`: approvals skip translation, `"Translate again"` returns `"notConfigured"`, and listings display their original text.
- On timeout, quota exhaustion (`403`/`429` on Free F0 tier), or API errors, `refresh_listing_translation` logs `[translations.refresh]` (including Azure's `{ error: { code, message } }`, never the key) and returns `"failed"`; the listing keeps showing its original text until an admin runs `"Translate again"`.
- If a target locale's translated output fails `fits_listing` (e.g., empty required field or mismatched list length), that locale is omitted and readers see the original text.

## Webhooks

None. Triggered synchronously from `decide_review` via `after()` or manually via `translate_listing_again`.
