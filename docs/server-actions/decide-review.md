# Server Action: `decide_review`

- **Purpose & Source:** Records an admin decision (`approved`, `changes_requested`, or `rejected`) on a review in progress, publishing the latest revision on approval and scheduling background translation. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`DecisionForm`](../../src/components/review/DecisionForm/DecisionForm.tsx) on `/prompts/[slug]/review`.
- **Input Schema & Validation:** `decide_review(p_review_id, p_decision, p_body)` RPC enforces valid decision, requires non-empty `p_body` when not `approved` (`MD422`), and max 5000 chars.
- **Auth & Authorization:** `decide_review` (`security definer`) requires `require_profile()`, `is_admin()` (`MD403`), and active review (`MD409`).
- **Side Effects:**
  - On `approved`: copies the latest revision into `posted_prompts` (`status = 'approved'`, `live_revision_id = v_revision.id`), triggering `copy_live_revision_models()` (copies `tested_models`, `recommended_models`, `output_examples`, `translations`, `file_translations`, `version`) and `stamp_review()`.
  - On `rejected`: sets `posted_prompts.status = 'rejected'` and `review_note = v_body` only if `status = 'pending'` (already-approved posts keep their live version).
  - Updates `prompt_reviews` (`status`, `closed_at`, `closed_by`) and appends a decision entry in `review_comments`.
  - When `decision !== "changes_requested"`, calls `refresh_public_post(slug)` (`updateTag`).
  - When `decision === "approved"`, registers `after()` to run `refresh_listing_translation(slug)` and `revalidateTag(..., "max")` if translated.
- **Result & Error Behavior:** Returns `{ status: "ok" }` or `{ status: "error", error_key, request_id? }`.
