# Server Action: `save_file_translation`

- **Purpose & Source:** Saves, replaces, or removes (when blank) a reviewer's manual translation of a revision's `.md` file for a specific locale. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`FileTranslationForm`](../../src/components/review/FileTranslationForm/FileTranslationForm.tsx) on the `file` tab of `/prompts/[slug]/review`.
- **Input Schema & Validation:** Validates `hasLocale(routing.locales, locale)` and `content.length <= MAX_FILE_BYTES` (200 KB); `save_file_translation(p_revision_id, p_locale, p_content)` RPC checks `^[a-z]{2}$`, max `204800` chars (`MD422`), and revision existence (`MD404`).
- **Auth & Authorization:** `save_file_translation` (`security definer`) requires `is_admin()` (`MD403`).
- **Side Effects:** Updates `prompt_revisions.file_translations` (removing key when `p_content` is null/blank). If the revision is currently `live_revision_id`, updates `posted_prompts.file_translations` immediately and returns `true`, triggering `refresh_public_post(slug)` (`updateTag`).
- **Result & Error Behavior:** Returns `{ status: "ok" }` or `{ status: "error", error_key, request_id? }`.
