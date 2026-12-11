# Feature: Listing & File Translations

Supports English (`en`) and Spanish (`es`, `/es`) without asking authors to author listings twice.

**Sources:** [`src/lib/translations/listingTranslations.ts`](../../../src/lib/translations/listingTranslations.ts), [`fileTranslations.ts`](../../../src/lib/translations/fileTranslations.ts), [`translatorMarkup.ts`](../../../src/lib/translations/translatorMarkup.ts), [`src/server/translations/translateListing.ts`](../../../src/server/translations/translateListing.ts), [`refreshListingTranslation.ts`](../../../src/server/translations/refreshListingTranslation.ts), [`actions.ts`](../../../src/server/translations/actions.ts), [`FileTranslationForm`](../../../src/components/review/FileTranslationForm/FileTranslationForm.tsx), [`TranslateAgainButton`](../../../src/components/prompt-detail/TranslateAgainButton/TranslateAgainButton.tsx)

## Machine Listing Translations (Azure AI Translator)

- **Translated fields:** `title`, `tagline`, `summary`, `highlights`, `usage_steps`, and screenshot `captions`.
- **Never machine-translated:** `.md` file content, `meant_for` (technologies stay as written), `file_name`, `author_handle`/byline, `category`/`kind` (already from message catalogues).
- **Markup protection (`translatorMarkup.ts`):** Backticked code, URLs, `@usernames`, and filenames (`file.md`, `Next.js`) are wrapped with `class="notranslate"` in HTML mode so Azure leaves them untouched.
- **Flow:**
  1. Admin approves a revision (`decide_review`).
  2. `after()` runs `refresh_listing_translation(slug)`: calls Azure `detect`, translates non-empty segments in one `translate` call, validates shape with `fits_listing`, saves via `save_listing_translations()`, and calls `revalidateTag(..., "max")`.
  3. Readers see the translated copy with a `"Translated automatically from ..."` note linking to the original language.
  4. Admins can re-run translation manually via **Translate again** (`translate_listing_again`) in `AuthorBar`.
- **API behavior:** `promptApi.ts` serves posted listings in their English (`en`) machine translation when authored in another language; `?q=` matches that English text.

## Manual File Translations (`file_translations`)

- Because agents follow `.md` files verbatim, `.md` files are **never machine-translated**.
- On `/prompts/[slug]/review` -> **File** tab, admins can paste or upload a manual translation per locale (`save_file_translation`, up to 200 KB; blank removes it).
- New revisions start with `{}` (`file_translations` are not carried forward when the `.md` file changes).
- Readers on `/prompts/[slug]` and `/prompts/[slug]/download` in that locale get the translated `.md` (with a reviewer-translation notice); **the API and CLI always serve the original file** (matching staff test runs and `sha256`).

## Not Built Yet

- Author editing of translations (admins can only re-run Azure or upload a file translation).
- Search matching across non-English locales.
- Carrying over file translations across revisions when the `.md` file did not change.
