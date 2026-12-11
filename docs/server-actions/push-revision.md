# Server Action: `push_revision`

- **Purpose & Source:** Pushes a new version (revision) of a posted prompt into the active review, or opens a new review against the live revision for an approved post. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`PostPromptForm`](../../src/components/upload/PostPromptForm/PostPromptForm.tsx) (in revise mode on the `revise` tab of `/prompts/[slug]/review`).
- **Input Schema & Validation:** `prompt_revision_schema` in [`src/lib/validation/promptPost.ts`](../../src/lib/validation/promptPost.ts) (file is optional; optional `note` up to 5000 chars). Checks `can_use_output_examples()` against `user_id` and existing `latest.output_examples` paths, and `checkFileContent()` if a new file is uploaded.
- **Auth & Authorization:** Reads latest revision under RLS, checks `getClaims()`, and calls `push_revision(...)` RPC (`security definer`), which requires `require_profile()`, `is_post_author(p_post_id)` (`MD403`), and a non-closed post (`MD409` if `rejected` or `withdrawn`).
- **Side Effects:**
  - Reopens `changes_requested` review or creates a new `prompt_reviews` row (`base_revision_id = live_revision_id`).
  - Inserts new `prompt_revisions` row (preserving staff `works_with`, `tested_models`, `recommended_models`, and `preview_line_count`, and copying `latest.content` / `file_name` if no file uploaded).
  - Updates `posted_prompts` immediately if `status = 'pending'` (never touches an approved post until approval).
  - Inserts optional revision note as a `review_comments` row.
- **Result & Error Behavior:** Returns `{ status: "ok", number }` (the new revision number), `{ status: "invalid", field_errors, note_too_long }`, or `{ status: "error", error_key, request_id? }`.
