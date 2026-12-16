# Prompt and Skill File Structure

The common skeleton for the `.md` files that mdstore lists: prompts, skills and agents. It is the structure of the file an agent reads, not of the listing around it (title, tagline, summary and the other listing fields come from the upload form). Quality rules for the content are in [Prompt Content Quality Rules](content-quality-rules.md).

Why one structure: the staff test every listing the same way ([Prompt Testing Procedure](../testing/prompt-testing-procedure.md)), and a reader who has installed one file should know where to look in the next.

## Skeleton

```markdown
---
name: <slug>
description: "<what it does, and when to use it>"
type: <prompt | skill | agent>
version: <the tested version, e.g. 1.2>
---

# <Title>

## Scope

What it covers, what it leaves alone, and what it is not for.

## Tool mapping

How it asks the user (the shared block below).

## Inputs

What it needs before it starts: the data to collect, or the state of the project and the questions that follow from it.

## Steps

### 1. <Read the project>

### 2. <Gather what is missing>

### 3. <Decide>

### 4. <Confirm with the user>

### 5. <Apply>

### 6. Verify against the plan

### 7. Final report

## Standards

The domain rules, grouped by topic.

### <Topic>
```

## Sections

- **Frontmatter.** Four keys: `name`, `description`, `type`, `version`. Keys are lowercase, `type` is lowercase (the same values as the listing's kind), and `version` is the version the staff tested, equal to the snapshot's version. The `description` is always in double quotes: a colon in an unquoted value would make the frontmatter invalid, and a skill's description is what decides when an agent loads it, so it says what the file does and when to use it. The listing's "suggested use" is a form field, not frontmatter.
- **`# Title`.** One `#` per file. Everything else is `##` for the blocks and `###` inside them; never skip a level.
- **Scope.** Three bullets at most: what the file defines, what it leaves where the project has it, and what it is not for (an empty repo, a project with no tests). A rule that stops the work early (for example "stop if the project is only a scaffold") is stated here and repeated in the step that applies it.
- **Tool mapping.** The same text in every file (below). A file that never asks the user leaves the section out.
- **Inputs.** What is needed before the first change. Mark optional items "(optional)". A missing required item is found, asked for or reported; it is never invented.
- **Steps.** Numbered `###` steps, each readable on its own. Keep the order of the skeleton and drop the steps a file doesn't need, but keep "Verify against the plan" and "Final report" last. A step that waits for the user ends the turn and says so.
- **Standards.** The rules the steps apply, as bullets with a bold lead-in (`- **Rule:** reason`). Group them by topic under `###` headings. Rules live here, not inside steps, so a step points to a topic instead of repeating it.
- **Final report.** What was applied, what was skipped or declined, what was left alone and anything unverified, followed by the requests for real data. When there is nothing to ask, the file says to write exactly one fixed line.

## Shared blocks

These two blocks are word for word the same in every file that has them, so a reader (and the tests) can rely on them.

### Tool mapping

```markdown
## Tool mapping

- **User Choice Tool:** your environment's interactive prompt or elicitation tool (e.g. `AskUserQuestion`, `question`, `ask_user`, MCP `elicitation/create`).
- **No choice control:** use a numbered Markdown list and wait for the user's reply.
```

### Verify against the plan

```markdown
### 6. Verify against the plan

When you finish, read the plan file again, not your memory of it, and compare it with the project as it is now, in the files and not in your own summary.

- **Each change in the plan** is applied.
- **Each item left alone** is untouched and still works with the rest.
- **Report any gap** and fix it, or say why you left it, in one sentence each.
```

## Working files

- **Plan:** a temporary checklist written before the first change, with one line per change and a "left alone" part. It is re-read to verify and deleted once the check passes. Name: `docs/<name>-plan.md`.
- **Decisions:** the permanent record of what the file chose where its rules are silent, adapted because the project forced it, or skipped because the user declined. Never a record of rules that were simply followed. Created or appended, never overwritten. Name: `docs/<name>-decisions.md`.
- A file that produces its own deliverables (for example a brief the user fills in) names them in Inputs or Steps; they are not the plan.

## Single file

The upload form takes one `.md` file, and the static size shown on the listing counts everything the agent loads. A file that links to a second one (for example a setup guide) either merges it in before upload or says in Scope that the second file is required, so the listing and the test snapshot cover both.

## Versions

A change to the structure changes the file's bytes, so it is a new version: a new snapshot in `mdstore-tests/<name>/tests/<version>/`, a new test design when a criterion or scenario changes, and the tests rerun. Restructure a file together with its next content change, not on its own.
