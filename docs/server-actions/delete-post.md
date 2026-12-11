# Server Action: `delete_post`

- **Purpose & Source:** Permanently deletes a posted prompt (and its cascading review/rating data) plus the owner's uploaded output example images from Storage. Defined in [`src/server/prompts/deletePost.ts`](../../src/server/prompts/deletePost.ts).
- **Called From:** [`DeletePostButton`](../../src/components/shared/DeletePostButton/DeletePostButton.tsx) on `/profile` and `/my-prompts`.
- **Input Schema & Validation:** Validates `post_id` against `UUID_PATTERN`.
- **Auth & Authorization:** Verifies session via `supabase.auth.getClaims()`, reads the post's `slug` under RLS, and calls `delete_post(p_post_id)` RPC (`security definer`), which requires `require_profile()`, post visibility (`MD404`), and `is_post_owner(p_post_id)` (`MD403` for co-authors/others).
- **Side Effects:**
  - Deletes `posted_prompts` row (cascading to `post_authors`, `prompt_reviews`, `prompt_revisions`, `review_comments`, `post_invites`, `prompt_ratings`, `prompt_test_runs`).
  - Calls `updateTag(POSTED_PROMPTS_TAG)` and `updateTag(getPostedPromptTag(post.slug))`.
  - Removes output example objects in `output-examples` Storage bucket under `${user_id}/` (co-authors' own folders cannot be deleted due to Storage RLS and are skipped; storage removal failures are logged without failing the delete).
- **Result & Error Behavior:** Returns `{ status: "ok" }` or `{ status: "error", error_key, request_id? }` (`unauthenticated`, `forbidden`, `notFound`, `notConfigured`, `server`).
