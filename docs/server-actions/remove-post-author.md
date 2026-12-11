# Server Action: `remove_post_author`

- **Purpose & Source:** Removes a co-author from a post (called by the owner) or allows a co-author to leave a post. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`AuthorsPanel`](../../src/components/review/AuthorsPanel/AuthorsPanel.tsx) on `/prompts/[slug]/review`.
- **Input Schema & Validation:** `remove_post_author(p_post_id, p_user_id)` RPC deletes only rows with `role = 'coauthor'` (raises `MD404` if not found or if targeting the owner).
- **Auth & Authorization:** `remove_post_author` (`security definer`) requires `require_profile()` and `is_post_owner(p_post_id) or v_user = p_user_id` (`MD403` otherwise). The owner can never be removed.
- **Side Effects:** Deletes the row from `public.post_authors` and calls `refresh_public_post(slug)` (`updateTag`) to update the public byline.
- **Result & Error Behavior:** Returns `{ status: "ok" }` or `{ status: "error", error_key, request_id? }`.
