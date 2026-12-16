# Posting Form & Storage Uploads

**Sources:** [`src/components/upload/PostPromptSection/PostPromptSection.tsx`](../../../../src/components/upload/PostPromptSection/PostPromptSection.tsx), [`PostPromptForm`](../../../../src/components/upload/PostPromptForm/PostPromptForm.tsx), [`src/lib/forms/PromptPostForm.ts`](../../../../src/lib/forms/PromptPostForm.ts), [`src/lib/validation/promptPost.ts`](../../../../src/lib/validation/promptPost.ts), [`src/server/prompts/actions.ts`](../../../../src/server/prompts/actions.ts)

## Validation & Form Rules

- Shared rules in `promptPost.ts` check:
  - `kind`: `"prompt" | "skill" | "agent"`
  - `category`: `"ux-ui" | "frontend" | "code-conventions" | "software-architecture" | "backend"`
  - `title` (3–80 chars), `tagline` (10–140 chars), `summary` (20–400 chars)
  - `meantFor` (1–6 items, max 60 chars each), `highlights` (1–7 items, max 160 chars each), `usageSteps` (1–8 items, max 300 chars each)
  - `file`: `.md` file up to 200 KB (`MAX_FILE_BYTES`), non-empty UTF-8
  - `outputExamples`: **at least 1 screenshot required** (PNG/JPEG/WebP, max 2 MiB each, optional caption up to 120 chars; no DB upper bound since `20261203000000`)
  - `coauthors`: up to 10 distinct valid usernames (`CoauthorPicker` using `search_usernames`)
- On submit error, `PromptPostForm` focuses the first invalid field in `PROMPT_POST_FIELDS` order.

## Image Upload & Submission Flow

1. Browser uploads selected screenshot files directly to Supabase Storage bucket `output-examples` under `<user_id>/<uuid>.<ext>`.
2. Form submits `FormData` (containing Storage paths, captions, `.md` file, and metadata) to `postPrompt`.
3. `postPrompt` validates ownership of image paths (`can_use_output_examples`), inserts into `posted_prompts` (`status = 'pending'`), adds named co-authors via `add_post_coauthor`, refreshes cache tags, and returns the created `slug` + any `coauthors_not_added`.
4. Note: `works_with`, `tested_models`, and `recommended_models` are no longer on the upload form; staff record test runs separately.
