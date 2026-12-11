# Server Action: `add_review_comment`

- **Purpose & Source:** Posts a thread comment, a line comment (on `new` or `old` side), or a suggested line-range replacement on a review in progress. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`CommentForm`](../../src/components/review/CommentForm/CommentForm.tsx) (in `ReviewBody`, `LineThread`, `RevisionFile`, and `DiffTable`) on `/prompts/[slug]/review`.
- **Input Schema & Validation:** Passed to `add_review_comment` RPC (`security definer`), which enforces: 1–5000 char body (optional when `p_suggestion` is provided), valid `p_line_side` (`"new" | "old"`), line range within the target revision's file (or base file when `old`), and non-identical suggestion lines.
- **Auth & Authorization:** `add_review_comment` requires `require_profile()`, post author or admin (`MD404` otherwise to hide existence), and an active review (`open` or `changes_requested`, else `MD409`).
- **Side Effects:** Inserts one row into `public.review_comments` (with `suggestion_state = 'pending'` when `p_suggestion` is set).
- **Result & Error Behavior:** Returns `{ status: "ok" }` or `{ status: "error", error_key, request_id? }` mapped via `ERROR_KEYS_BY_CODE`.
