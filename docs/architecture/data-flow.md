# Architecture: Data Flow

## 1. Public Browsing & Listing Resolution

1. Request enters [`src/proxy.ts`](../../src/proxy.ts):
   - For `/prompts/[slug]`, checks `findPromptBySlug` -> `postedPromptExists` -> `postedPromptVisibleToRequest`; unknown/unauthorized slugs rewrite to `/${locale}/_unknown-prompt` (404).
   - Runs `next-intl` locale middleware and `refreshSupabaseSession()`.
2. [`PromptDetail`](../../src/components/prompt-detail/PromptDetail/PromptDetail.tsx) calls `getPromptView(slug)` (`src/server/prompts/getPromptView.ts`):
   - Checks `featuredPrompts` catalogue (`src/data/prompts.ts` + `src/lib/promptFiles.ts` cached read).
   - Otherwise calls `getPostedPrompt(slug, locale, "reader")` (`"use cache"` + `createPublicSupabase()`), reading only `status = 'approved'` rows, picking saved machine translations (`translations`) and reviewer file translations (`file_translations`) for `locale`.
   - If not publicly approved, falls back to uncached `getPostedPromptForViewer(slug)` (`createServerSupabase()`), which uses RLS to return pending/rejected/withdrawn posts only to their authors and admins.
3. [`PopularPrompts`](../../src/components/homepage/PopularPrompts/PopularPrompts.tsx) calls `list_popular_prompts(locale)` (`"use cache"` + `popular_prompts()` RPC) to rank up to 6 approved posts.

## 2. Upload, Live Preview & Collaborative Review

```text
Browser Form (PostPromptForm)
  ├─ Uploads screenshots directly to Supabase Storage (`output-examples/<user_id>/<uuid>.<ext>`)
  ├─ Broadcasts draft state via BroadcastChannel/localStorage ──► /upload/preview (PostPreview)
  └─ Submits FormData to postPrompt() Server Action
       ├─ Validates with promptPostSchema + checkFileContent()
       ├─ Inserts into posted_prompts (status = 'pending')
       │    └─ Trigger start_post_review() creates post_authors (owner), prompt_reviews #1, prompt_revisions #1
       ├─ Calls add_post_coauthor() for named co-authors
       └─ Calls updateTag()
```

During review (`/prompts/[slug]/review`):

- Authors push new revisions (`push_revision`), accept/reject line suggestions (`apply_suggestions`, `reject_suggestion`), or manage co-authors/invites.
- Staff run tests locally in `mdstore-tests` and publish runs via `POST /api/v1/staff/test-runs` (`record_test_runs` RPC), matching revisions by file `sha256` or revision number.
- Admins decide (`decide_review`): approving copies the latest revision into `posted_prompts` (`live_revision_id`), triggers `copy_live_revision_models()`, calls `updateTag()`, and schedules Azure AI Translator via `after()` -> `refresh_listing_translation()`.

## 3. Public API & CLI Flow

```text
mdstore CLI (npx mdstore add <slug>)
  ├─ GET /api/v1/prompts/[slug]      ──► PromptDetails (English, original file sha256, version)
  ├─ GET /api/v1/prompts/[slug]/file ──► Raw original .md bytes (free only; 403 for paid)
  ├─ Verifies UTF-8 SHA-256 matches metadata
  ├─ Resolves project-scoped path via targets.ts + paths.ts (root containment)
  └─ Writes file & updates mdstore.lock.json
```
