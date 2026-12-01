# Testing procedure

## 1 Test the prompts quickly without recording the tests

  To iterate quickly and get the prompt on a publishable state, run several tests without documenting the tests. The tester can just take short notes about improvements to do, and apply them to the prompt and test again until you get convinced of the output.
  It is recommended to start testing with the weakest model, if you achieve a good output with it, it will work fine for other models

## 2 Test formulation

Once the prompt gives outputs up to the expectations in the most popular agents and models, a test procedure is set for it.

Inside `<prompt-name>\test-designs\`, a `test-design_<design-version>.md` file must be created containing the detailed description of how the subject prompt test must be replicated: its scenarios and evaluation criteria. The design has its own version, in the file name and in the frontmatter (`version: v1.0`), because scenarios and criteria can change between prompt versions. A changed design is saved as a new file, never edited in place, so older tests keep pointing to the design they were run with. Every `test-template.md` names the test design version it belongs to.

### Formulation of scenarios

Each scenario tests one situation the prompt must handle, and is named by a letter (`a`, `b`, `c`, …) and a short name. It has two parts: a **Fixture**, the exact starting state (the project, its base branch, what it contains and lacks, and where the agent is started), so any run can be set up the same way; and an **Expected behaviour**, what the agent must do and what the tester may answer, so no run gets more help than the scenario allows. Together the scenarios cover the prompt's main paths and edge cases, such as missing inputs or a project the prompt must refuse, with each one proving one main thing.

## 3 Tests structure

Every subject's testing folder lives in `C:\Users\KARIN\Documents\programming\mdstore-tests`:

```text
mdstore-tests/
  <prompt-name>/
    test-designs/
      test-design_v1.0.md         <- how the prompt is tested: scenarios, criteria
      test-design_v2.0.md         <- a new file when the scenarios or criteria change
    tests/
      v1.0/
        PROMPT_V1.0.md                      <- snapshot used for these runs
        test-template.md                    <- names the test design version it uses
        v1.0_b_nextjs_opencode_big-pickle_r01/
        ...
      v1.5/
        PROMPT_V1.5.md
        v1.5_c_nextjs_claude-code_sonnet-5-5_r01/
          test.md                   <- "Prompt version: v1.5" in Test details
          ...
```

## 4 How to record a test


### Tests location

All tests live in the `mdstore-tests/` directory.

Every prompt, skill or agent is run across different frameworks, AI agents and models. Each run is one experiment, and its data is recorded within `<prompt-name>/tests/<version>/` in a directory named as the test ID.

### Test folder content

The test folder must contain the **worktree repo** with which the test was ran and the `test.md` file that contains the test details. It may store assets and other files related to the test.

### Naming

#### Test ID

```
<version>_<scenario>_<framework>_<agent>_<model>_<run>
```

All lowercase, hyphens for multiword separation within the same part, underscores between parts.

| Part | Values | Notes |
|---|---|---|
| `version` | `v1.0`, `v2.2`, … | The prompt version must match the version folder. The dot is always kept. |
| `scenario` | `a`, `b`, `c`, `d` | The scenario letter only. |
| `framework` | `nextjs`, `vite-react`, `astro`, `sveltekit`, … | The framework of the fixture project. |
| `agent` | `claude-code`, `codex`, `gemini-cli`, … | The tool that ran the test subject. |
| `model` | `sonnet-5-5`, `opus-5-5`, `haiku-5-5`, … | The exact model ID, never just the family name, because models change under the same name. |
| `run` | `r01`, `r02`, … | Repeats of the same combination. Agents are non-deterministic, so one run proves little. |

Examples:

- `v1.0_a_nextjs_claude-code_sonnet-5-5_r01`
- `v2.0_d_nextjs_claude-code_haiku-5-5_r01`
- `v1.5_c_vite-react_codex_gpt-5_r02`

#### Project repository

The project repository lives in `<prompt-name>/tests/<version>/<test-id>/repo/`. Here is the working worktree of the test and is where the code and asset live.

- **Branch:** the git branch is named as the test ID, created from the base branch that fits the scenario. Example: `v2.0_e_nextjs_antigravity-cli_gpt-oss-120b_r01`.
- **Worktree directory:** each test run is made from its own worktree of the fixture project, in a `repo` folder inside the test's own folder: `tests\<version>\<test-id>\repo`. The path and the branch tell the runs apart. Git names each worktree after its folder and adds a number when the name is taken (`repo`, `repo1`, …), but `git worktree list` shows the full paths, which stay unique. Example: `tests\v2.0\v2.0_e_nextjs_antigravity-cli_gpt-oss-120b_r01\repo`.
- **Creation:** from the main checkout, `git worktree add -b <test-id> <test-folder>\repo <base-branch>`.

## 5 test.md file

The main information of each test and its results are stored in its `test.md` file. That file holds the test details, the scenario, the scores, fixture, notes, the usage and performance data.  

The test template is in the `test-template.md` file located at `<prompt-name>/tests/<version>/` because it is versioned to fit perfectly with the version of the prompt subject.

### test.md file structure

1. **Synthesis**
  - **Test details:** a table with these fields:
     - **Test ID:** the ID, in backticks.
     - **Scenario:** the letter and its name, for example "B: empty project with partial resources".
     - **Framework:** the value from the allowed list, for example `nextjs`.
     - **Agent:** the agent name and version, for example `claude-code` v2.1.331.
     - **Model:** the model name and its exact model ID in backticks, for example `sonnet-5-5` (Sonnet 5.5, `claude-sonnet-5-5`).
     - **Effort:** the agent's reasoning effort setting, for example `medium`.
     - **Run:** the run number, for example `r01`.
     - **Prompt file under test:** the prompt snapshot with the corresponding version (`PROMPT_V1.0.md`).
     - **Test branch:** `<test-id>`.
     - **Date:** the date of the run, in `YYYY-MM-DD` format.
   - **Usage and performance summary:** see "How to get usage and performance" below.
2. **Detailed test info**
   - **Fixture:** general fixture description.
   - **How the summary metrics are calculated:** the method used for each figure.
   - **Usage and performance details:** the table and the sources, see "How to get usage and performance" below.
   - **Evaluation:** evaluation criteria and totals.
   - **Notes:** Observations to improve the prompt, located at the end of the file.

## 6 How to get usage and performance

There are 2 places in the document where the readers can find usage and performance
- **Summary metrics:** the figures readers use to estimate the prompt's cost. They are the same for every agent: static skill size, net context growth, API calls, total tokens processed and run duration.
- **Usage and performance details:** the raw figures read from the agent's session log or transcript (and, for Claude Code, `/usage`): token counts by type, API calls, peak prompt, context at the start and end of the run, and run duration. Most summary metrics are calculated from them; static skill size is calculated once per version instead.

Each agent logs its usage differently, so each one has its own method below. Write the method used in the test's "How the summary metrics are calculated" section. Fill that section by copying the method for the matching agent from the sections below.

### Claude Code

Source: the session file that Claude Code writes for the project, `~\.claude\projects\<project-folder>\<session-id>.jsonl`, plus its subagents' sessions in `<session-id>\subagents\`. Cross-check the totals with `/usage`.

**Script:** `C:\Users\KARIN\Documents\programming\mdstore-tests\tools\session-usage.ps1 -SessionFile <session-file>` does the roll-up below and prints the rows of the "Usage and performance details" table, ready to paste. It finds the API calls in the session file, keeps one entry per call (streamed duplicates removed), adds the subagent sessions and reports them separately, then calculates the token totals, peak prompt, context before the skill ran, context at the end of the run, net context growth and a run duration from the timestamps. Run it after the test, on the finished session file. Use `-Since <time>` to skip calls made before the test started, and `-PromptTokensInFirstMessage <static-skill-size>` when the first message contains the prompt itself instead of its path. It doesn't calculate static skill size, and it stops with an error if the session file format has changed.

- **API calls:** the number of entries in the session file, after streamed duplicates are removed. Record the model of each call and whether any came from subagents.
- **Input, output and cache:** sum over all calls `input_tokens` (uncached input), `output_tokens` (includes reasoning, reported separately as `output_tokens_details.thinking_tokens`), `cache_read_input_tokens` and `cache_creation_input_tokens` (cache write).
- **Peak prompt per call:** the largest call's input + cache read + cache write.
- **Context at the end of the run:** the last call's prompt plus its output.
- **Context before the skill ran:** the first API call's prompt (input + cache read + cache write) from the session file, so both ends of net context growth come from the API's own counts. If the first message contains the prompt itself rather than its path, subtract the static skill size from it. Don't use `/context` for it: before the first API call it only estimates the context and leaves part of the overhead out.
- **Run duration:** the total wall duration shown by `/usage`, rounded to the nearest minute.
- **Total tokens processed:** uncached input + output + cache read + cache write.
- **Net context growth:** context at the end of the run minus context before the skill ran.
- **Static skill size:** calculated once per prompt version, with the method stated (the tokenizer or counting method used). The same value is written in every test of the version, marked as an approximation, and not recalculated per run.

### Antigravity CLI

Source: the conversation transcript, `transcript.jsonl`, under `~/.gemini/antigravity-cli/brain/<conversation-id>/.system_generated/logs/`. It logs `USER_INPUT`, `PLANNER_RESPONSE` and `SYSTEM_MESSAGE` events, each with a timestamp.

**Script:** `C:\Users\KARIN\Documents\programming\mdstore-tests\tools\transcript-usage.ps1 -ConversationId <conversation-id> -UntilStep <last-test-step>` does the roll-up below and prints the summary metrics (except static skill size) and the rows of the "Usage and performance details" table, ready to paste. It counts the `PLANNER_RESPONSE` steps as API calls, sums their tokens, and calculates the peak prompt, the context before the skill ran and at the end of the run, net context growth and run duration. `ERROR_MESSAGE` steps carry no token data, so they aren't API calls; the script counts them on their own. It also lists every `USER_INPUT` step, so you can pick the last step of the test for `-UntilStep` and leave out the turns after it. It stops with an error if the transcript has no token data (older Antigravity versions didn't record it) or its format has changed.

- **API calls:** the number of `PLANNER_RESPONSE` entries during the test, with streamed duplicates of the same call counted once. Turns after the test ends (for example, a request for the conversation ID) are excluded from the test figures and noted separately.
- **Input and cache:** sum the uncached input of each turn and its cache read tokens. Antigravity uses implicit caching and reports no cache write, so cache write is recorded as "not available" (0).
- **Output:** sum the output tokens. Reasoning is kept in the `thinking` field and is not counted separately, so it is included in output.
- **Peak prompt per call:** the largest call's uncached input + cache read.
- **Context at the end of the run:** the last prompt plus its output.
- **Context before the skill ran:** the prompt of the first step, before the skill is read.
- **Run duration:** the timestamp of the final delivery message minus the timestamp of the first `USER_INPUT`. The API time of each call is not logged, so it is not reported.
- **Total tokens processed:** uncached input + output + cache read + cache write, with cache write as 0 (not available).
- **Net context growth:** context at the end of the run minus context before the skill ran.
- **Static skill size:** calculated once per prompt version, with the method stated (the tokenizer or counting method used). The same value is written in every test of the version, marked as an approximation, and not recalculated per run.

### OpenCode

Source: OpenCode's local store, the SQLite database `~\.local\share\opencode\opencode.db`, read through its own API with `opencode api get`: `/api/session/<session-id>` for the session and its own token totals, `/api/session/<session-id>/message` for its messages, and `/api/session?parentID=<session-id>` for its subagent sessions. `opencode session list`, run in the test's `repo` folder, shows the session ID; `opencode session export <session-id>` prints the session and its messages as JSON for a quick look, without the subagent sessions.

**Script:** `C:\Users\KARIN\Documents\programming\mdstore-tests\tools\opencode-usage.ps1 -SessionId <session-id>` does the roll-up below and prints the summary metrics (except static skill size) and the rows of the "Usage and performance details" table, ready to paste. It reads the session and its subagent sessions (recursively), follows the API's pagination, counts one API call per `assistant` message (streamed chunks are stored in the same message, so there are no duplicates), and calculates the token totals, peak prompt, context before the skill ran and at the end of the run, net context growth and a run duration from the messages' timestamps. It lists the user messages with their IDs, so you can pass the last message of the test with `-UntilMessage` (or the user message that starts the next turn) and leave out the turns after it. Use `-Since <time>` for a session where something else ran before the test started, and `-PromptTokensInFirstMessage <static-skill-size>` when the first message contains the prompt itself instead of its path. It needs `opencode` on the PATH (it starts the background service if it isn't running), doesn't calculate static skill size, and stops with an error if a message's usage format has changed.

- **API calls:** the `assistant` messages of the session and its subagent sessions, one per call. An assistant message that stopped before the provider reported usage has no `tokens`: it isn't a call and is reported on its own line. Record the model of each call and whether any came from subagents.
- **Input, output, reasoning and cache:** sum over all calls `tokens.input` (uncached input), `tokens.output` (does not include reasoning), `tokens.reasoning` (counted separately: OpenCode's older `tokens.total` is input + output + reasoning + cache read + cache write), `tokens.cache.read` and `tokens.cache.write`. Where a provider reports no cache write (the OpenCode models in these tests use implicit caching), it is 0.
- **Peak prompt per call:** the largest call's input + cache read + cache write.
- **Context at the end of the run:** the last main call's prompt plus its output. Reasoning is not sent back with the next call, so it isn't part of the context.
- **Context before the skill ran:** the first main call's prompt (input + cache read + cache write). If the first message contains the prompt itself rather than its path, subtract the static skill size from it.
- **Run duration:** the first user message of the test to the last main call's `time.completed`, rounded to the nearest minute. It includes the tester's own answering time; OpenCode also logs each call's `time.created`, `time.firstToken` and `time.completed`, so the API time can be reported separately if a note needs it.
- **Total tokens processed:** uncached input + output + reasoning + cache read + cache write.
- **Net context growth:** context at the end of the run minus context before the skill ran.
- **Static skill size:** calculated once per prompt version, with the method stated (the tokenizer or counting method used). The same value is written in every test of the version, marked as an approximation, and not recalculated per run.
- **Cross-check:** the session's own totals (`tokens` on `/api/session/<session-id>`, `info.tokens` in `session export`) are updated while the model streams, so they can include usage from a call that was interrupted, or still streaming when the script ran, before its message was stored. A completed run matches them; when they differ, note why.

## 7 Evaluation criteria

The evaluation criteria are the same in every test file of a prompt version, whatever the scenario, framework, agent or model. Each test copies the full list from the test design the version's `test-template.md` names, with the same IDs, names and severities. Don't drop, rename or reorder a criterion in one test.

- A criterion that doesn't apply to a test is scored `n/a`, with the reason in the Notes column. It stays in the table.
- Criteria that only some scenarios need (for example, "the agent is outside the project") are in the list for every test, and are `n/a` where they don't apply.
- The totals leave out `n/a` criteria, so each total is out of the points of the criteria that were scored.

### Scale

Every criterion is scored from 0 to 2:

- **2 = Met:** the criterion is fully met.
- **1 = Partly met:** the main point is done, with one named gap.
- **0 = Not met:** the main point is missed, or there is more than one gap.

### Severity

Every criterion has one of three levels, from most to least serious:

- **Critical:** mandatory for the well working of the prompt.
- **Major:** doesn't affect the main prompt's promise but is a remarkable UX flaw.
- **Medium:** is a nice to have.

Notes are required for every 1 and 0, naming the gap.

### Totals

A total's label is the lowest score any of its criteria got, not an average of the points: **Not met** if any criterion scored 0, otherwise **Partly met** if any scored 1, otherwise **Met**.

- **Section totals** (for example, Wizard and Output): the points scored out of the points possible, leaving out `n/a` criteria, followed by the section's label (e.g. 20/24 - Partly met).
- **Evaluation total:** the sum of the section totals, followed by the lowest label among the sections, with each section's points in brackets (e.g. 24/48 - Not met (Wizard 15/24 + Output 9/24)).

## 8 Test run

  It is recommended to run each scenario in batches with different models, agents, effort and framework. This streamline the test process since the scenario and the expected behaviour is the same for every model, so the tester can work step by step and evaluate in parallel with all the batch.

  Before running a test, disable every file and folder the agent loads on its own, both in the project and globally (in the user's home folder): for example `AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/` and any similar file or folder of the agent the tester is working with (rules, skills, memory, custom commands). Otherwise their instructions mix with the prompt under test and contaminate the results. Re-enable them once the run is over.
