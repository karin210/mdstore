# Test data: usage and performance of a prompt

Status (2026-12-02): built and tested on the local stack. The migrations `20261201000000_add_prompt_test_runs.sql` and `20261202000000_add_tested_version.sql` are **not applied to `mdstore-prod` yet**; push them together with the app code that uses them (`npm run db:push -- --remote`).

The staff test every prompt version before it is approved (see [`testing-procedure.md`](testing-procedure.md)). This feature carries what they measured onto the site:

- the review page gets a **Tests** tab with the runs of each revision;
- the listing (`/prompts/[slug]`) gets a **Usage and performance** section with:
  - the file's static size;
  - the average context the prompt adds;
  - the average tokens processed;
  - the shortest, average and longest run time;
- the listing's **Tested with** section gets a table of the agents, models and effort the runs used (`TestSetups`), so a post the staff tested no longer reads as untested;
- the listing's **version** is the version the staff tested (`v3.1` → `3.1`), shown in the purchase card.

The runs are published from `mdstore-tests` with a local script. Nobody types the figures in.

## Product rules

- **Only admins publish test runs** and choose which ones count. Authors see their post's runs on the review page but can't change them.
- **Runs belong to a revision, not to the post.** A new file is a new prompt to test: a revision with a changed file starts with no runs. A revision that only changes the listing text keeps the same file, so the same runs match it.
- **The file decides the revision.** The script sends the SHA-256 of the file it tested. The site attaches the runs to the newest revision of the post with exactly that file. A file that differs by one character matches nothing, so runs never land on a file they weren't measured with.
- **The listing shows the live revision's runs.** Nothing is copied on approval: once a revision is live, its runs are public.
- **The tested version is the listing's version.** The script sends the version with the runs, and it labels their revision. Approval makes it the post's version, which the listing and the CLI show. Publishing to the live revision changes the version at once.
- **A public post's version never goes down.** A version lower than the live one is refused before any run is written. A revision approved without a version keeps the live one (`1` for a new post), so publish the runs before approving.
- **Leaving a run out doesn't delete it.** An admin unchecks a run (a broken run, for example). It stays listed, dimmed, and can be counted again.
- **Approving without test data is allowed** but takes a second, explicit click.
- **The figures are averages over the runs that count.** The static size is estimated from the file (characters ÷ 4, rounded to 50 tokens, `estimate_context_tokens`), the same method as the testing procedure.

## The approval flow

1. **The authors post or revise the prompt.** The review opens, or a new revision joins it, as usual ([`review-workflow.md`](review-workflow.md)).
2. **The staff test the revision's file.**
   - Save the exact file of the revision under review (the one the authors uploaded) as `mdstore-tests\<prompt-folder>\tests\<version>\PROMPT_V<x>.md`, the version's snapshot.
   - Run the scenarios, recording each run in its own `test.md` as the testing procedure says.
   - Fill in the usage figures. The evaluation can still be pending: publishing only needs the test details and the usage summary.
3. **Check what will be sent:**
   ```powershell
   tools\publish-prompt-test.ps1 -Prompt visual-identity-aligner-prompt -Version v3.1 -DryRun
   ```
   It prints every run it read, the tests it skipped because they are still pending, and the snapshot's hash.
4. **Publish:** the same command without `-DryRun`. It signs in with the admin account, sends the runs and prints:
   - the revision they went to and its version;
   - whether that revision is live or under review;
   - how many runs were added and updated.
5. **Review them on the site.** Open the review's **Tests** tab (the script prints the link).
   - It shows the "Usage and performance" block exactly as the listing will show it, then every run.
   - Uncheck any run that shouldn't count and click **Save**.
   - Use the revision chips to see another revision's runs.
6. **Approve** in the Conversation tab. The Tests tab says which version approval publishes. If the revision has no run that counts, the first click shows a warning and the button changes to **Approve without test data**. Click it to approve anyway, or **Cancel**.
7. **The listing shows the figures and the version.** Approval refreshes the public page.

**Later changes:**

- **More runs for a live version** (another agent or model): publish again. Runs are added or updated by test ID, and the listing updates without a new review.
- **A fix to a run's figures:** correct the `test.md` and publish again.
- **A new revision with a changed file:** it has no runs until its file is tested and published.

## The script: `publish-prompt-test.ps1`

Lives in `mdstore-tests\tools\`. Full help: `Get-Help .\publish-prompt-test.ps1 -Full`.

```powershell
tools\publish-prompt-test.ps1 -Prompt <prompt-folder> -Version <version> [-Revision <n>] [-DryRun]
```

| Parameter   | Meaning                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| `-Prompt`   | The prompt's folder in `mdstore-tests`, e.g. `visual-identity-aligner-prompt`.                                |
| `-Version`  | The tested version, as its folder under `tests\` is named, e.g. `v3.1`. Sent as `3.1`: the listing's version. |
| `-Revision` | Optional. Publish to this revision number instead of matching the snapshot's hash.                            |
| `-DryRun`   | Read and check the tests and print what would be sent, without signing in.                                    |

### One-time setup

- **`<prompt-folder>\publish.json`** names the post on the site:
  ```json
  { "slug": "visual-identity-aligner" }
  ```
- **Environment variables:**

  | Variable                 | Value                                                                                       |
  | ------------------------ | ------------------------------------------------------------------------------------------- |
  | `MDSTORE_API_URL`        | The site, e.g. `http://localhost:3000`. Default: production (the same variable as the CLI). |
  | `MDSTORE_SUPABASE_URL`   | The site's `NEXT_PUBLIC_SUPABASE_URL`.                                                      |
  | `MDSTORE_SUPABASE_KEY`   | The site's `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (public by design).                       |
  | `MDSTORE_ADMIN_EMAIL`    | The admin account's email.                                                                  |
  | `MDSTORE_ADMIN_PASSWORD` | Optional. Without it the script asks for the password and doesn't echo it.                  |

  The variables last only for the PowerShell window they are set in. Set them in the window that runs the script, or in your PowerShell profile for the setup you use most.

### Local or production

The four variables choose where the runs go. They must all point at the same environment: the token comes from `MDSTORE_SUPABASE_URL`'s project and the site at `MDSTORE_API_URL` only accepts tokens from its own project. `.env.local` points at the local stack, so don't copy its values for production.

**Local** (the site from `npm run dev`, the local Supabase stack from `npx supabase start`):

```powershell
$env:MDSTORE_API_URL      = 'http://localhost:3000'
$env:MDSTORE_SUPABASE_URL = 'http://127.0.0.1:54321'   # "API URL" in npx supabase status
$env:MDSTORE_SUPABASE_KEY = 'sb_publishable_…'         # "Publishable key" in npx supabase status
$env:MDSTORE_ADMIN_EMAIL  = '<your local admin email>'
```

- The post must exist on the local site, under the slug in `publish.json`.
- The account must be an admin in the local database ([`local-supabase-setup.md`](local-supabase-setup.md)).

**Production** (`siteConfig.url`, the hosted Supabase project):

```powershell
Remove-Item Env:MDSTORE_API_URL -ErrorAction SilentlyContinue   # unset: the script uses production
$env:MDSTORE_SUPABASE_URL = 'https://<project-ref>.supabase.co'
$env:MDSTORE_SUPABASE_KEY = 'sb_publishable_…'
$env:MDSTORE_ADMIN_EMAIL  = '<your production admin email>'
```

- Take the URL and the **publishable** key from the Supabase dashboard (**Project Settings → API Keys**). They are the values of `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel's Production environment. Never use the secret (`service_role`) key: the script doesn't need it.
- `MDSTORE_API_URL` must be unset (or the production URL). A value left over from a local session sends the runs to the local site, signed with a token it rejects.
- Before the first publish, check that production has what the script needs:
  - **the endpoint**: the commit that added `POST /api/v1/staff/test-runs` is deployed (it is on `main`);
  - **the database**: the test-run and version migrations are applied (`npm run db:push`);
  - **your account**: it is in `admins` in the hosted project ([`roles-and-access.md`](roles-and-access.md)). Being an admin locally doesn't count.

In both cases, run `-DryRun` first, then the same command without it.

### What it reads

From each `tests\<version>\<test-id>\test.md`:

| Field              | Where                                   | Example in `test.md`                                   | Sent as                                       |
| ------------------ | --------------------------------------- | ------------------------------------------------------ | --------------------------------------------- |
| Test ID            | Test details: "Test ID"                 | `` `v3.0_c_nextjs_opencode_big-pickle_r01` ``          | `test_id` (must match the test's folder name) |
| Scenario           | Test details: "Scenario"                | `C: built project with an existing design`             | `scenario`                                    |
| Framework          | Test details: "Framework"               | `` `nextjs` ``                                         | `framework`                                   |
| Agent              | Test details: "Agent"                   | `` `opencode` v2.3.0 ``                                | `agent`, `agent_version`                      |
| Model              | Test details: "Model"                   | `` `big-pickle` (Big Pickle, `opencode/big-pickle`) `` | `model_name`, `model_id`                      |
| Effort             | Test details: "Effort"                  | `` `high` ``, or `` `n/a` `` for a model without one   | `effort` (null for `n/a`)                     |
| Date               | Test details: "Date"                    | `2026-12-01`                                           | `run_date`                                    |
| Net context growth | Usage summary: "Net context growth"     | `65,385 tokens (…)`                                    | `net_context_growth`                          |
| Total tokens       | Usage summary: "Total tokens processed" | `1,933,637`                                            | `total_tokens`                                |
| Run duration       | Usage summary: "Run duration"           | `23 min (…)`                                           | `duration_minutes`                            |

- A test with any of these still `_pending_` is **skipped** and listed. The other tests are still published.
- A value that can't be read **stops the script**, naming the file and the field, so a run is never published half-read.
- The figures come from the **Usage and performance summary**, not the details table. Keep the two consistent: if they disagree, the summary is what the listing shows.

### How it picks the revision

The snapshot is `tests\<version>\PROMPT_V<x>.md` (`v3.1` → `PROMPT_V3.1.md`). The script hashes its exact UTF-8 bytes, leaving out a byte order mark because the site stores uploads without one. The site picks the newest revision of the post with that hash, i.e. the same as the `sha256` that `GET /api/v1/prompts/[slug]` gives for the live file.

If the snapshot was edited after it was tested (even line endings), nothing matches. Restore the tested file, or pass `-Revision`.

### Errors

| Message                                            | Cause and fix                                                                                                               |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `Missing …\publish.json`                           | Create it with the post's slug.                                                                                             |
| `No snapshot at …`                                 | Add `PROMPT_V<x>.md` to the version folder, or pass `-Revision`.                                                            |
| `No test of this version is ready to publish.`     | Every test is still pending; fill in the test details and usage summary.                                                    |
| `…: can't read <field> from '…'`                   | The `test.md` field doesn't follow the template's format (see the table above).                                             |
| `…: its Test ID (…) doesn't match its folder (…)`  | Rename the folder or fix the Test ID.                                                                                       |
| `Set <VARIABLE> first`                             | Set the environment variable (see the setup).                                                                               |
| `Couldn't sign in as …`                            | Wrong email or password, or the Supabase URL or key points to another project.                                              |
| `The site refused the runs: … 401`                 | The token was missing, invalid or expired. Run the script again.                                                            |
| `… 403 Only admins publish test runs.`             | The account isn't in `admins`, or has no username yet.                                                                      |
| `… 404 No revision matches` / `Post not found`     | The snapshot isn't the file of any revision of the post, or the slug in `publish.json` is wrong.                            |
| `… 422 The test runs are invalid.`                 | A value is out of range (negative figures, a text too long). When the body fails validation, the response lists the issues. |
| `… 422 Version … is lower than the live version …` | A public post's version never goes down. Check the `-Version` folder.                                                       |

## The endpoint: `POST /api/v1/staff/test-runs`

`src/app/api/v1/staff/test-runs/route.ts`. It is the API's only write, and admins only.

- **Auth:** `Authorization: Bearer <Supabase access token>`, from the admin's password sign-in. The handler builds a Supabase client that acts as that user (`createTokenSupabase`, `src/server/supabase/tokenClient.ts`), so `auth.uid()`, `is_admin()` and row-level security work exactly as on the site. No service key or API token exists.
- **Body** (validated with zod; give `sha256` or `revision`; `version` is optional, 1 to 3 numbers):
  ```json
  {
    "slug": "visual-identity-aligner",
    "sha256": "7d933de5…",
    "version": "3.1",
    "runs": [
      {
        "test_id": "v3.0_c_nextjs_opencode_big-pickle_r01",
        "scenario": "C: built project with an existing design",
        "framework": "nextjs",
        "agent": "opencode",
        "agent_version": "2.3.0",
        "model_id": "opencode/big-pickle",
        "model_name": "Big Pickle",
        "effort": null,
        "run_date": "2026-12-01",
        "net_context_growth": 65385,
        "total_tokens": 1933637,
        "duration_minutes": 23
      }
    ]
  }
  ```
  1 to 200 runs per call.
- **Answer:** `{ "slug", "revision_number", "version", "is_live", "inserted", "updated" }` (`version`: the revision's, null when none was ever sent). Errors use the API's usual `{ status, message }` shape: 401 (no or bad token), 403 (not an admin), 404 (no such post, or no revision has this file), 422 (invalid body or run, with `issues` when the body fails validation), 500 (with a `requestId`).
- **Cache:** when the runs belong to the live revision, the handler marks the listing's cache tag stale (`revalidateTag(…, "max")`), so the page updates on its next visit.

## Data

`prompt_test_runs` (migration `20261201000000_add_prompt_test_runs.sql`): one row per run and revision, unique by `(revision_id, test_id)`.

- **Columns:** `test_id`, `scenario`, `framework`, `agent`, `agent_version`, `model_id`, `model_name`, `effort`, `run_date`, `net_context_growth`, `total_tokens`, `duration_minutes`, `included`.
- **Bookkeeping:** `post_id`, `revision_id`, `created_by`, `created_at`, `updated_at`.
- Deleting the post or the revision deletes its runs.

| Function                                                                           | Who    | What                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `record_test_runs(p_slug, p_content_sha256, p_revision_number, p_runs, p_version)` | admins | Finds the revision (by number, or the newest with that file hash), upserts the runs by test ID (an update keeps `included`) and labels the revision with `p_version` (the post too when it is live). Raises `MD403`, `MD404` (post or revision) and `MD422` (invalid run or version, or one lower than the live version). |
| `set_test_runs_included(p_revision_id, p_included_ids)`                            | admins | The listed runs count, the revision's other runs are left out.                                                                                                                                                                                                                                                            |

**Row-level security** (no write policies; the functions write):

- visitors and every user read the runs of an approved post's live revision;
- the post's authors and admins read every revision's runs.

## Code map

| Part                           | Where                                                                                                                                                                                     |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types, columns and the figures | `src/lib/testRuns/testRuns.ts` (`TestRun`, `TEST_RUN_COLUMNS`, `summarize_test_runs`) + its tests                                                                                         |
| Listing data                   | `src/server/prompts/postedPrompts.ts` embeds the runs and keeps the live revision's (`test_summary` on `PromptView`)                                                                      |
| Listing sections               | `src/components/prompt-detail/UsagePerformance/` (the figures; in `PromptListing`, the route index and the skeleton) and `TestSetups/` (agents, models and effort, inside `TestedModels`) |
| Review data                    | `src/server/reviews/reviewData.ts` (`test_runs` on `ReviewPageData`)                                                                                                                      |
| Tests tab                      | `src/components/review/TestRunsPanel/`, tab `tests` in `reviewHref.ts`, wired in `ReviewBody.tsx`                                                                                         |
| Choosing which runs count      | `set_test_runs_included` server action in `src/server/reviews/actions.ts`                                                                                                                 |
| Approval warning               | `src/components/review/DecisionForm/DecisionForm.tsx` (`latest_revision_test_runs`)                                                                                                       |
| Endpoint and token client      | `src/app/api/v1/staff/test-runs/route.ts`, `src/server/supabase/tokenClient.ts`                                                                                                           |
| Database and tests             | `supabase/migrations/20261201000000_add_prompt_test_runs.sql`, `supabase/tests/database/test_runs.test.sql`                                                                               |
| Tested version                 | `20261202000000_add_tested_version.sql` + `tested_version.test.sql`; `version` on `Revision` and `PromptListingView`; the purchase card in `PromptListing`; `packages/cli/src/version.ts` |
| Script                         | `mdstore-tests/tools/publish-prompt-test.ps1`                                                                                                                                             |
| Copy                           | `promptDetail.performance` and `review.tests` / `review.decision.*Untested` in `src/i18n/locales/{en,es}`                                                                                 |

## Testing

- `npm test -- --project site`: the figures (`testRuns.test.ts`).
- `npm run db:test`: publishing, matching by hash and by number, re-publishing, leaving runs out, and who sees which runs (`test_runs.test.sql`).
- By hand, on the local stack:
  1. post a prompt whose file is a snapshot;
  2. publish with the script;
  3. check the Tests tab, uncheck a run and save;
  4. approve and check the listing;
  5. edit one character of the snapshot: the script should get "No revision matches".

## Not built yet

- Recommended models. "Tested with" shows only the runs' table now; the old `works_with`, `tested_models` and `recommended_models` columns are no longer shown (the API still returns `worksWith`), and nothing marks a model as recommended. It could return as a staff choice on the Tests tab.
- Test data in the public JSON API (`GET /api/v1/prompts/[slug]`).
- Deleting a run from the site (unchecking leaves it out; deleting needs SQL).
- A browser (Playwright) test of the Tests tab and the listing section.
