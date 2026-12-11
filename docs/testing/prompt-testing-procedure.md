# Prompt Testing Procedure (`mdstore-tests`)

Defines how mdstore staff empirically test prompt, skill, and agent submissions locally before approving them and publishing their usage/performance data.

## 1. Quick Iteration & Test Formulation

- Start iterating with the weakest target model before formulating formal tests.
- Create `mdstore-tests/<prompt-name>/test-designs/test-design_<design-version>.md` (never edit an older design in place; save new versions as new files).
- Each scenario (`a`, `b`, `c`, ...) specifies a **Fixture** (exact starting repo/branch/files) and **Expected behaviour**.

## 2. Folder Layout & Naming (`C:\Users\KARIN\Documents\programming\mdstore-tests`)

```text
mdstore-tests/
  <prompt-name>/
    publish.json                          <- { "slug": "<site-slug>" }
    test-designs/test-design_v1.0.md
    tests/
      v1.0/
        PROMPT_V1.0.md                    <- exact snapshot under test
        test-template.md
        <test-id>/                        <- <version>_<scenario>_<framework>_<agent>_<model>_<run>
          test.md                         <- details, summary metrics, usage table, evaluation
          assets/                         <- screenshots/videos of output
          repo/                           <- temporary git worktree (deleted after evaluation)
```

- **Test ID format:** `<version>_<scenario>_<framework>_<agent>_<model>_<run>` (lowercase, hyphens inside parts, underscores between parts, e.g. `v3.0_c_nextjs_opencode_big-pickle_r01`).
- **Worktree hygiene:** Disable personal user-level agent files (`~/AGENTS.md`, `~/.claude/`, `~/.agents/`) with `.test-disabled` before running so instructions do not contaminate results; remove temporary `repo/` worktrees and branches (`git worktree remove --force`, `git branch -D`) once `test.md` and `assets/` are recorded.

## 3. Usage, Performance & Evaluation

- **Helper scripts in `mdstore-tests\tools\`:**
  - Claude Code: `session-usage.ps1 -SessionFile <jsonl>` (cross-checked with `/usage`)
  - Antigravity CLI: `transcript-usage.ps1 -ConversationId <id> -UntilStep <step>`
  - OpenCode: `opencode-usage.ps1 -SessionId <id>`
- **Summary metrics:** Static skill size (approximated once per version), net context growth, API calls, total tokens processed, and run duration (minutes).
- **Evaluation criteria:** Scored `2` (Met), `1` (Partly met, note required), `0` (Not met, note required), or `n/a` (excluded from totals), across `Critical`, `Major`, and `Medium` severities. Section/total labels equal the lowest score among scored criteria.

## 4. Publishing Runs to mdstore

Run from `mdstore-tests`:

```powershell
tools\publish-prompt-test.ps1 -Prompt <prompt-folder> -Version <vX.Y> -DryRun
tools\publish-prompt-test.ps1 -Prompt <prompt-folder> -Version <vX.Y>
```

Requires `MDSTORE_SUPABASE_URL`, `MDSTORE_SUPABASE_KEY`, `MDSTORE_ADMIN_EMAIL` (and optional `MDSTORE_API_URL`, defaulting to production). Hashes `PROMPT_V<x>.md` and calls `POST /api/v1/staff/test-runs`.
