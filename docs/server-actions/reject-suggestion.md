# Server Action: `reject_suggestion`

- **Purpose & Source:** Marks a pending line suggestion as rejected, with an optional reply comment on the same line. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`SuggestionCard`](../../src/components/review/SuggestionCard/SuggestionCard.tsx) on `/prompts/[slug]/review`.
- **Input Schema & Validation:** Trims `reply`; `reject_suggestion(p_comment_id, p_reply)` RPC checks reply `<= 5000` chars (`MD422`).
- **Auth & Authorization:** `reject_suggestion` (`security definer`) requires `require_profile()`, `is_post_author()` (`MD403`; `MD404` if hidden), active review (`MD409`), and `suggestion_state = 'pending'` (`MD409`).
- **Side Effects:** Sets `suggestion_state = 'rejected'`, `resolved_by`, and `resolved_at` on the suggestion row, and inserts a line comment on `line_side = 'new'` if `p_reply` is non-empty.
- **Result & Error Behavior:** Returns `{ status: "ok" }` or `{ status: "error", error_key, request_id? }`.
