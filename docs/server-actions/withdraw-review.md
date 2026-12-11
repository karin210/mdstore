# Server Action: `withdraw_review`

- **Purpose & Source:** Withdraws a review in progress on behalf of the post's owner. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`WithdrawButton`](../../src/components/review/WithdrawButton/WithdrawButton.tsx) in the sidebar of `/prompts/[slug]/review`.
- **Input Schema & Validation:** `withdraw_review(p_review_id)` RPC checks review existence and state (`open` or `changes_requested`, else `MD409`).
- **Auth & Authorization:** `withdraw_review` (`security definer`) requires `require_profile()` and `is_post_owner(v_review.post_id)` (`MD403` for co-authors and admins).
- **Side Effects:** Sets `prompt_reviews.status = 'withdrawn'`, `closed_at`, `closed_by`; if the post was `pending`, sets `posted_prompts.status = 'withdrawn'` (already-approved posts keep their live version); inserts a `'withdrawn'` decision entry in `review_comments`.
- **Result & Error Behavior:** Returns `{ status: "ok" }` or `{ status: "error", error_key, request_id? }`.
