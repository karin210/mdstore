# Feature: Test Data & Tested Versions

Status: built and tested on the local stack, and live on `mdstore-prod` (`20261201000000_add_prompt_test_runs.sql` and `20261202000000_add_tested_version.sql` are applied).

**Sources:** [`src/lib/testRuns/testRuns.ts`](../../../src/lib/testRuns/testRuns.ts), [`src/app/api/v1/staff/test-runs/route.ts`](../../../src/app/api/v1/staff/test-runs/route.ts), [`src/components/review/TestRunsPanel/TestRunsPanel.tsx`](../../../src/components/review/TestRunsPanel/TestRunsPanel.tsx), [`src/components/prompt-detail/UsagePerformance/UsagePerformance.tsx`](../../../src/components/prompt-detail/UsagePerformance/UsagePerformance.tsx), [`TestedModels`](../../../src/components/prompt-detail/TestedModels/TestedModels.tsx), [`TestSetups`](../../../src/components/prompt-detail/TestSetups/TestSetups.tsx)

## Product Rules

- **Staff-published only:** Only admins publish test runs (`POST /api/v1/staff/test-runs` via `mdstore-tests/tools/publish-prompt-test.ps1`) and toggle which runs count (`set_test_runs_included`). Authors see runs on the review's **Tests** tab without editing them.
- **Revision-scoped by SHA-256:** Runs attach to the newest revision whose `.md` file matches the snapshot's UTF-8 SHA-256 (or an explicit `-Revision`), so edits to the file reset test coverage until re-tested.
- **Tested version:** Publishing runs with `-Version v3.1` labels the revision `"3.1"`. Approval copies it to `posted_prompts.version` (or keeps the existing version, `"1"` for new posts). Public versions never decrease (`version_parts()` comparison raises `MD422`).
- **Soft exclusion:** Unchecking a run sets `included = false` (dimmed on Tests tab, excluded from `summarize_test_runs`), never deleting the row.
- **Listing sections:** Live revision's included runs power **Tested with** (`TestSetups`: agent, version, model, effort) and **Usage and performance** (`UsagePerformance`: static token size via `estimate_context_tokens`, average net context growth, average total tokens, min/avg/max run time).

## Approval Flow

1. Staff snapshot the revision file as `mdstore-tests/<prompt>/tests/<version>/PROMPT_V<x>.md` and run scenarios (see [`docs/testing/prompt-testing-procedure.md`](../../testing/prompt-testing-procedure.md)).
2. Staff dry-run `tools\publish-prompt-test.ps1 -Prompt <folder> -Version <vX.Y> -DryRun`, then publish without `-DryRun` (signing in with admin email/password).
3. Admin reviews the **Tests** tab on `/prompts/[slug]/review`, excludes any broken runs, and approves on the **Conversation** tab.

## Not Built Yet

- Recommended models UI (legacy `works_with`, `tested_models`, `recommended_models` columns are hidden on the listing UI, though `worksWith` remains in the API).
- Exposing test-run summaries in `GET /api/v1/prompts/[slug]`.
- Deleting individual runs from the UI.
- Playwright browser tests for the Tests tab and Usage/Performance section.
