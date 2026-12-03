# Listing translations

The site has two languages (English, and Spanish under `/es`). Its own copy lives in the message catalogue, but a posted listing's text is what its author typed, in one language. Asking authors to write every listing twice would put people off posting, so the site translates it.

**How it works in one line:** when an admin approves a revision, Azure AI Translator (Microsoft's machine translation service, on its free tier) translates the listing's text into the site's other languages once, the result is saved with the revision, and readers see the listing in their language with a note linking to the original. The `.md` file is never machine-translated: a reviewer can add a translation of it by hand ([The file](#the-file)).

## What is translated

| Translated                                                              | Never translated                                                                                |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Title, tagline, summary, highlights, suggested use                      | The `.md` file, by the machine: a reviewer adds its translation by hand ([The file](#the-file)) |
| The screenshots' captions (and so their alt text)                       | File name, author handle and byline                                                             |
| The home page cards (title and summary) and the API's title and tagline | Category and kind: their labels already come from the message catalogue                         |
|                                                                         | "Meant for": it lists technologies, which stay as the author or the reviewer wrote them         |

Inside the translated text, backticked code, URLs, `@usernames` and file names (`brand-brief.md`, `Next.js`) are sent marked `class="notranslate"` and come back unchanged (`src/lib/translations/translatorMarkup.ts`). Anything else is up to the translator: it usually leaves product names alone, but not always (`React` on its own once came back in Spanish as "Reacciona", which is why "Meant for" isn't sent at all), and a command outside backticks may get translated. Authors who want something kept exactly should put it in backticks (the form already asks for that in one field's hint).

## The flow

1. **An admin approves a revision** (`decide_review` in `src/server/reviews/actions.ts`). The database copies the revision's `translations` onto the post as usual. A freshly approved revision has none yet, so for a few seconds the listing shows its original text in every language.
2. **After the response is sent**, `after()` runs `refresh_listing_translation(slug)` (`src/server/translations/refreshListingTranslation.ts`), still as the admin:
   - it reads the live revision's text;
   - `translate_listing()` (`src/server/translations/translateListing.ts`) asks Azure Translator's `detect` method which language the title, tagline and summary are in (it must be one of the site's, or the run fails), then sends every non-empty field in one `translate` request to each other site language (`from` set to the detected one, `textType=html`, empty captions stay empty);
   - each translation is checked against the original (`fits_listing`: no empty field, the same number of items in every list, empty captions kept empty); one that doesn't fit is dropped, so that language shows the original;
   - `save_listing_translations()` stores the result on the revision and, since it is live, on the post.
3. **The cached pages refresh**: `after()` can't use `updateTag`, so it calls `revalidateTag(tag, "max")`. The first visit after that may still get the untranslated page while it refreshes in the background; the next one gets the translation.
4. **Readers see the listing in their language** (`toPromptView(row, locale)` in `src/server/prompts/postedPrompts.ts`): the translation when the listing was written in another language and one is saved, otherwise the original. A translated listing shows "Translated automatically from Spanish. Read the original", linking to the same page in the original language.

Pending posts are never translated: only their authors and the admins see them, and they read the original.

## Data

Both `prompt_revisions` and `posted_prompts` have a `translations jsonb` column (`supabase/migrations/20261203010000_add_listing_translations.sql`), `'{}'` until translated:

```json
{
  "source_locale": "es",
  "locales": {
    "en": {
      "title": "…",
      "tagline": "…",
      "summary": "…",
      "highlights": ["…"],
      "usage_steps": ["…"],
      "captions": ["…", ""]
    }
  }
}
```

- **The revision keeps its own copy; approval copies the live one onto the post** (the `copy_live_revision_models` trigger), like `output_examples`. The listing page, the home page and the API read the post, in the queries they already make: no extra query, no join.
- **Only admins write it**, through `save_listing_translations(p_revision_id, p_translations)` (`MD403` for anyone else, `MD422` if it isn't a JSON object of up to 64 KB, `MD404` for an unknown revision). The insert policy refuses a new post that carries one, so authors can't plant their own.
- **The app checks the shape on read** (`read_listing_translations` in `src/lib/translations/listingTranslations.ts`): a malformed value, or a language the site doesn't have, is ignored and the original shows.
- **Size**: the listing's fields have length limits, so one translation is about 4.5 KB at most, usually 1–2 KB. Postgres compresses values over 2 KB and stores them apart from the row. No index: nothing filters or sorts by it.
- **Caching**: the cached reads take the locale as an argument (`getPostedPrompt(slug, locale)`, `list_popular_prompts(locale)`), so each language has its own cache entry under the same tags.

## Setup

The service is a Translator resource in Azure (Azure portal → Create a resource → Translator), on the **Free F0** pricing tier: 2 million characters a month at no cost. One listing is a few thousand characters (the `detect` request isn't metered), so the free tier covers hundreds of approvals a month. When the month's quota runs out, the service refuses requests (403 or 429) rather than charging: the run is logged as failed and the listing keeps its original text until "Translate again" next month. Moving the resource to a paid tier is the only way it could cost money.

Three environment variables, server only (never `NEXT_PUBLIC_`), in `.env` or `.env.local` for local work and in Vercel's Production environment:

| Variable                    | Value                                                                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AZURE_TRANSLATOR_KEY`      | Key 1 or Key 2 of the resource (Keys and Endpoint). Rotate one while the other is in use.                                                                            |
| `AZURE_TRANSLATOR_REGION`   | The resource's location as Azure writes it (`westus2`, `southcentralus`…). A key with the wrong region is refused with 401.                                          |
| `AZURE_TRANSLATOR_ENDPOINT` | Optional. Defaults to the global `https://api.cognitive.microsofttranslator.com/`. A custom-domain endpoint works too: give its base up to `/translator/text/v3.0/`. |

Without the key or the region, the site works as before: approvals skip the translation, every listing shows its original text, and "Translate again" says translations aren't set up. Errors (a wrong key, the quota, a timeout after 20 seconds) are logged as `[translations.refresh]` with the service's own error code, never the key.

## The file

The `.md` file is the product: an agent follows it, so a machine translation that drops or bends an instruction would quietly break it. It is never sent to Azure. Instead, an admin can add a translation of it by hand, which the listing page then shows in that language.

- **Where**: the review page's **File** tab, for admins only, under the file: **Translate the file** (`FileTranslationForm` in `src/components/review/`). Pick the language, paste the whole translated Markdown or load it from a `.md` file (UTF-8, up to 200 KB, like the original), and save. Saving again replaces it; **Remove** deletes it. The form works on the revision picked in the tab, live or still in review.
- **Stored** in `file_translations jsonb` on `prompt_revisions` and `posted_prompts` (`supabase/migrations/20261203020000_add_file_translations.sql`): `{ "es": "<the whole file>" }`, `'{}'` for none. Only `save_file_translation(p_revision_id, p_locale, p_content)` writes it (`MD403` for anyone but an admin, `MD422` for a bad language code or a file over 204,800 characters, `MD404` for an unknown revision; blank content removes the language). Saving on the live revision updates the post at once and refreshes its cached pages (action `save_file_translation` in `src/server/reviews/actions.ts`); on a revision in review, approval copies it onto the post (`copy_live_revision_models`). The insert policy refuses a new post that carries one.
- **A new revision starts without one**: its file changed, so the old translation no longer matches. Translate the new file again before or after approving it; until then every language shows the original.
- **What readers get** (`toPromptView` in `src/server/prompts/postedPrompts.ts`, via `pick_file_translation` in `src/lib/translations/fileTranslations.ts`): on `/prompts/[slug]` in a language that has a translation, the rendered file, its download (`/es/prompts/[slug]/download`), and its length, context estimate and excerpt are the translation's, with the note "Translated from the original by the mdstore reviewers. The staff's tests ran on the original, which the CLI and the API serve." Any other language gets the original. The figures under "Usage and performance" still come from the staff's test runs of the original.
- **The API and the CLI always serve the original** (`get_api_prompt_view` asks for `"original"`): it is what the staff tested, and the CLI checks it against its `sha256`.

Which language the original file is in isn't recorded: a translation is simply the file for one language. Adding one in the original's own language would replace the original on that language's page, so don't.

## Admins: "Translate again"

On a live listing, the bar for authors and admins has a **Translate again** button for admins (`TranslateAgainButton`, action `translate_listing_again` in `src/server/translations/actions.ts`, which checks `is_admin()` before calling the API). Use it:

- for listings approved before translations existed (a backfill: open each one and click it);
- after a failed run (the server log shows why);
- when a translation reads badly: the new run replaces it.

The button shows the outcome: translated, not set up, nothing approved to translate, not allowed, or failed.

## The API

The public API answers in English (`promptApi.ts`): a listing written in Spanish comes with its English title and tagline (list) and its English text (detail), once translated. The `?q=` search matches that English text, not the original. The file and its `sha256` are the original.

## Changing it

- **Another site language**: add it to `routing.locales`; the schemas and the translator's target list take it from there (its code must be one Azure Translator knows, as `en` and `es` are). Existing listings get it the next time they are translated (approval or "Translate again").
- **Another field to translate**: add it to `ListingText` and `LISTING_TEXT_SCHEMA`, to `listing_segments` and `listing_from_segments`, to the text `refresh_listing_translation` sends, to `fits_listing`, and to where `toPromptView` reads it. Old translations without it fail the schema and show the original until translated again.
- **Stop translating a field**: the reverse; translations saved with it still read fine (the extra key is ignored), and the page shows the original (how "Meant for" was taken out).
- **Keep more text untranslated**: add its pattern to `PROTECTED_PATTERN` in `translatorMarkup.ts` (and a case to its test).
- **Another translation service**: replace `translate_listing()` in `translateListing.ts`; it only has to return a `ListingTranslations` (or null), and the rest of the flow stays as it is.

## Not built

- Authors can't correct a translation; an admin can only run it again.
- Authors can't add or see a file translation on the review page; only admins see the form.
- A file translation isn't carried over to a new revision, even when the file barely changed.
- Translations of revisions that are no longer live are kept (a few KB each).
- Search on the site and in the API doesn't look at the other language.
