# Caching & Revalidation

## Cached Functions (`"use cache"`)

| Function               | File                                                                                 | Cache Key / Tags                             | Lifetime             | Client Used                          |
| ---------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------- | -------------------- | ------------------------------------ |
| `readPromptMarkdown`   | [`src/lib/promptFiles.ts`](../../src/lib/promptFiles.ts)                             | Filesystem read                              | Default              | None (`node:fs/promises`)            |
| `getPostedPrompt`      | [`src/server/prompts/postedPrompts.ts`](../../src/server/prompts/postedPrompts.ts)   | `POSTED_PROMPTS_TAG`, `posted-prompt-<slug>` | `cacheLife("hours")` | `createPublicSupabase()` (anonymous) |
| `list_posted_prompts`  | [`src/server/prompts/postedPrompts.ts`](../../src/server/prompts/postedPrompts.ts)   | `POSTED_PROMPTS_TAG`                         | `cacheLife("hours")` | `createPublicSupabase()` (anonymous) |
| `list_popular_prompts` | [`src/server/prompts/popularPrompts.ts`](../../src/server/prompts/popularPrompts.ts) | `POSTED_PROMPTS_TAG`                         | `cacheLife("hours")` | `createPublicSupabase()` (anonymous) |

### Safety Rules

- **Never use `cookies()` or `createServerSupabase()` inside `"use cache"`:** `createPublicSupabase()` uses `@supabase/supabase-js` with `persistSession: false` so RLS treats all cached reads as anonymous (`status = 'approved'` only). Pending, rejected, or withdrawn posts can never enter the shared cache.
- **Locale-keyed cache entries:** `getPostedPrompt(slug, locale, file_choice)` and `list_popular_prompts(locale)` accept `locale` as an argument so each language has its own cache entry under the shared tags.
- **Never cache outages:** Failed Supabase queries throw errors instead of returning `null` or `[]`, preventing transient outages from being cached as "not found" or empty.

## Cache Invalidation

- **Inside Server Actions (`updateTag`):** Immediately expires tagged caches for the user's next render. Called in:
  - `postPrompt` (`POSTED_PROMPTS_TAG`, `getPostedPromptTag(slug)`)
  - `delete_post` (`POSTED_PROMPTS_TAG`, `getPostedPromptTag(slug)`)
  - `change_username` (`POSTED_PROMPTS_TAG`, updating cached bylines)
  - `rate_prompt` (`getPostedPromptTag(slug)`, `POSTED_PROMPTS_TAG`)
  - `decide_review` (when `approved` or `rejected`), `set_test_runs_included`, `add_post_coauthor` (when `added`), `remove_post_author`, `accept_post_invite`, `save_file_translation` (when live)
  - `translate_listing_again` (when `translated`)
- **Outside Server Actions (`revalidateTag(tag, "max")`, stale-while-revalidate):**
  - `after()` callback in `decide_review` (since `updateTag` cannot run inside `after()`, the first post-translation visit may see untranslated text while regenerating in the background).
  - `POST /api/v1/staff/test-runs` when `result.is_live` is true.
