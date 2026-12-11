# Server Action: `postPrompt`

- **Purpose & Source:** Submits a new prompt, skill, or agent for review on behalf of the signed-in user. Defined in [`src/server/prompts/actions.ts`](../../src/server/prompts/actions.ts).
- **Called From:** [`PostPromptForm`](../../src/components/upload/PostPromptForm/PostPromptForm.tsx) on `/upload`.
- **Input Schema & Validation:** `promptPostSchema` in [`src/lib/validation/promptPost.ts`](../../src/lib/validation/promptPost.ts) via `readSubmission()` and `read_coauthors()` in [`src/server/prompts/submission.ts`](../../src/server/prompts/submission.ts), plus `can_use_output_examples()` (verifying uploaded image paths belong to the caller's folder) and `checkFileContent()` (UTF-8, non-empty, max 200 KB).
- **Auth & Authorization:** Calls `get_signed_in_profile()` (requires authenticated user with `@username`). Inserts into `posted_prompts` under RLS (`auth.uid() = author_id`, `status = 'pending'`, `version = '1'`, empty translations).
- **Side Effects:**
  - Inserts into `posted_prompts` (trigger `start_post_review` creates `post_authors` owner row, `prompt_reviews` #1, and `prompt_revisions` #1). Retries once with a random 6-char suffix on slug collision (`23505`).
  - Adds any named co-authors via `add_post_coauthor` RPC.
  - Calls `updateTag(POSTED_PROMPTS_TAG)` and `updateTag(getPostedPromptTag(slug))`.
- **Result & Error Behavior:** Returns `{ status: "submitted", slug, coauthors_not_added }`, `{ status: "invalid", fieldErrors }`, or `{ status: "error", errorKey, requestId? }` (`unauthenticated`, `usernameRequired`, `notConfigured`, `server`).
