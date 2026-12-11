# Server Action: `add_post_coauthor`

- **Purpose & Source:** Adds an existing user by `@username` as a co-author of a post. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`AuthorsPanel`](../../src/components/review/AuthorsPanel/AuthorsPanel.tsx) on `/prompts/[slug]/review` (and called internally from `postPrompt` when creating a post with co-authors).
- **Input Schema & Validation:** `add_post_coauthor(p_post_id, p_username)` RPC strips leading `@` and spaces and matches `lower(username)` against `public.profiles`.
- **Auth & Authorization:** `add_post_coauthor` (`security definer`) requires `require_profile()` and `is_post_owner(p_post_id)` (`MD403`).
- **Side Effects:** Inserts `(p_post_id, v_coauthor, 'coauthor')` into `public.post_authors` when found and not already an author. Calls `refresh_public_post(slug)` (`updateTag`) when outcome is `"added"` so the public byline updates.
- **Result & Error Behavior:** Returns `{ status: "ok", outcome: "added" | "already_author" | "not_found" }` or `{ status: "error", error_key, request_id? }`.
