# Server Action: `translate_listing_again`

- **Purpose & Source:** Re-runs Azure AI Translator on a live posted listing (used to backfill older approvals, retry failures, or replace poor translations). Defined in [`src/server/translations/actions.ts`](../../src/server/translations/actions.ts).
- **Called From:** [`TranslateAgainButton`](../../src/components/prompt-detail/TranslateAgainButton/TranslateAgainButton.tsx) (inside `AuthorBar`) on `/prompts/[slug]`.
- **Input Schema & Validation:** Validates `slug` against `SLUG_PATTERN` inside `refresh_listing_translation()`.
- **Auth & Authorization:** Checks `supabase.rpc("is_admin")` first so non-admins cannot spend translation quota (`"forbidden"`), and `save_listing_translations` re-checks `is_admin()` in the database.
- **Side Effects:** Calls Azure AI Translator (`detect` + `translate`), saves result via `save_listing_translations()`, and when outcome is `"translated"`, calls `updateTag(POSTED_PROMPTS_TAG)` and `updateTag(getPostedPromptTag(slug))`.
- **Result & Error Behavior:** Returns `TranslationOutcome`: `"translated" | "notConfigured" | "notFound" | "forbidden" | "failed"`.
