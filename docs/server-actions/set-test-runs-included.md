# Server Action: `set_test_runs_included`

- **Purpose & Source:** Selects which published test runs of a revision count toward the listing's "Usage and performance" and "Tested with" figures. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`TestRunsPanel`](../../src/components/review/TestRunsPanel/TestRunsPanel.tsx) on the `tests` tab of `/prompts/[slug]/review`.
- **Input Schema & Validation:** `set_test_runs_included(p_revision_id, p_included_ids)` RPC verifies `p_revision_id` exists (`MD404`).
- **Auth & Authorization:** `set_test_runs_included` (`security definer`) requires `require_profile()` and `is_admin()` (`MD403`).
- **Side Effects:** Updates `prompt_test_runs.included` for all rows of `revision_id` (`true` if in `p_included_ids`, `false` otherwise; unchecked runs are dimmed, never deleted). Calls `refresh_public_post(slug)` (`updateTag`).
- **Result & Error Behavior:** Returns `{ status: "ok" }` or `{ status: "error", error_key, request_id? }`.
