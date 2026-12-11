# Server Action: `apply_suggestions`

- **Purpose & Source:** Accepts one or more pending line suggestions (optionally edited by the author), applies them to the review's latest revision, and pushes one combined new revision. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`SuggestionCard`](../../src/components/review/SuggestionCard/SuggestionCard.tsx) and [`SuggestionBatch`](../../src/components/review/SuggestionBatch/SuggestionBatch.tsx) on `/prompts/[slug]/review`.
- **Input Schema & Validation:** Passed to `apply_suggestions(p_review_id, p_suggestions, p_note)` RPC, which validates non-empty suggestions array, ensures no duplicate/overlapping line ranges, verifies each suggestion is still `pending` and not outdated (`locate_suggestion`), and checks resulting file is non-empty and `<= 204800` chars.
- **Auth & Authorization:** `apply_suggestions` (`security definer`) requires `require_profile()`, `is_post_author()` (`MD403` — staff cannot push versions), and active review (`MD409`).
- **Side Effects:** Locks the post row, calls `push_revision()` once with the patched file and `p_note`, and marks each applied `review_comments` row as `suggestion_state = 'accepted'` with `applied_revision_id`, `applied_suggestion` (if edited), `resolved_by`, and `resolved_at`.
- **Result & Error Behavior:** Returns `{ status: "ok", number }` (new revision number) or `{ status: "error", error_key, request_id? }`.
