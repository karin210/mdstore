# UI / UX: User Flows

## 1. Browse, Inspect & Download/Install

- **Goal:** Evaluate a prompt's real output and cost, then download or install it.
- **Entry:** `/` (`PopularPrompts`) -> `/prompts/[slug]`.
- **Steps:** Filter by category (`FeaturedPromptGrid`) -> open listing -> view `OutputExamples` (click thumbnail for `OutputExampleLightbox`) -> review `TestedModels` & `UsagePerformance` -> read `MarkdownFile` -> click download (`/prompts/[slug]/download`) (the `npx mdstore add <slug>` line for skills/agents is hidden until the CLI is on npm).
- **States:** `PromptDetailSkeleton` while loading; empty `OutputExamples` shows placeholders; empty `TestedModels` shows untested note; unknown slug shows `404.md`.

## 2. Sign Up / Sign In & Manage Account

- **Goal:** Create an account or authenticate to upload, rate, or review.
- **Entry:** Header "Sign in" or redirect from `/profile`, `/my-prompts`, `/upload/preview` -> `/login`.
- **Steps:** Choose Sign-up or Sign-in tab -> fill validated fields (`HelperChunks` shows live password/email rules) -> submit (`SubmitButton` shows `busyLabel` in flight) -> if confirmation enabled, `"checkEmail"` notice -> click email link (`/auth/confirm`) -> redirected to `next`. On `/profile`, inspect uploads or update username (30-day cooldown), email, or password.
- **States:** Field focus moves to first error on invalid submit; `FormAlert` displays safe server errors with `requestId` or confirmation failures (`?error=confirm`).

## 3. Upload & Live Preview

- **Goal:** Submit a new prompt/skill/agent for review and inspect its live listing appearance.
- **Entry:** `/upload`.
- **Steps:** Sign in (and pick `@username` if missing) -> fill listing metadata, attach `.md` file, upload output example image(s), optionally search/add co-authors -> optionally click "Preview listing" to open `/upload/preview` live -> submit (`postPrompt`).
- **States:** Signed-out state shows `"Sign in to post"`; upload failure highlights first invalid field; success shows `"Sent for review"` with link to `/prompts/[slug]/review` and warns if any co-author could not be added.

## 4. Collaborative Review & Approval

- **Goal:** Refine a submission via PR-style revisions, comments, and suggestions, then publish.
- **Entry:** `/reviews` (admins), `/my-prompts` or `/profile` (authors), `/prompts/[slug]` `AuthorBar`, or `/invite/[token]`.
- **Steps:** Inspect **Conversation**, **File** (line comments, suggestions, admin file translation), **Changes** (field diffs + line diff), **Tests** (admin `included` toggles), or **Revise** (push new revision) -> authors accept/edit/reject suggestions (`SuggestionCard` / `SuggestionBatch`) -> admin decides (`DecisionForm`: Approve, Request changes, Reject; warns if no counted test runs).
- **States:** `ReviewSkeleton` during load; closed reviews disable forms (read-only); two-step inline confirmation for withdraw/remove-author/delete.
