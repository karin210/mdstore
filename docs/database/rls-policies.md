# Row-Level Security (RLS) Policies

RLS is enabled on **all** `public` tables and enforced on `storage.objects`. With RLS enabled, any operation without an explicit policy is denied by default.

## Policy Matrix by Table

| Table | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
| --- | --- | --- | --- | --- |
| `posted_prompts` | `status = 'approved'`, or `(select auth.uid()) = author_id`, or `is_post_author(id)`, or `is_admin()` (`anon`, `authenticated`) | `authenticated` only if `(select auth.uid()) = author_id`, `status = 'pending'`, `review_note/reviewed_at/reviewed_by` null, `version = '1'`, `translations = '{}'`, `file_translations = '{}'` | None (dropped in `20261116000000`; changes go through RPCs) | None (goes through `delete_post()`) |
| `admins` | None | None | None | None |
| `profiles` | Everyone (`using (true)`, `anon`, `authenticated`) | `authenticated` where `(select auth.uid()) = user_id` | None (goes through `change_username()`) | None |
| `post_authors` | `exists (select 1 from posted_prompts p where p.id = post_id)` (`anon`, `authenticated`) | None (via trigger/RPCs) | None | None (via `remove_post_author()`) |
| `prompt_reviews` | `authenticated` where `is_post_author(post_id) or is_admin()` | None (via trigger/RPCs) | None (via RPCs) | None |
| `prompt_revisions` | `authenticated` where `is_post_author(post_id) or is_admin()` | None (via trigger/RPCs) | None (via RPCs) | None |
| `review_comments` | `authenticated` where `is_post_author(post_id) or is_admin()` | None (via RPCs) | None (via RPCs) | None |
| `post_invites` | None | None | None | None |
| `prompt_ratings` | `authenticated` where `user_id = (select auth.uid())` | None (via `rate_prompt()`) | None (via `rate_prompt()`) | None (via `rate_prompt()`) |
| `prompt_test_runs` | `is_admin()` or `is_post_author(post_id)` or `posted_prompts` is `approved` and `live_revision_id = revision_id` (`anon`, `authenticated`) | None (via `record_test_runs()`) | None (via `set_test_runs_included()`) | None |
| `storage.objects` (`output-examples`) | `authenticated` where folder[1] = `auth.uid()` (bucket is public for direct URLs) | `authenticated` where folder[1] = `auth.uid()` | None | `authenticated` where folder[1] = `auth.uid()` |

## Traps & Design Notes

1. **`(select auth.uid())` wrapping:** Wrapping `auth.uid()` inside `(select auth.uid())` allows Postgres to evaluate the user ID once per query instead of per row.
2. **Never cache viewer queries:** Pending/rejected/withdrawn posts return `null` to anonymous readers (`createPublicSupabase()`). Cached functions (`"use cache"`) must strictly use `createPublicSupabase()` so private rows never enter shared caches.
3. **PostgREST ambiguity on `posted_prompts` <-> `prompt_reviews`:** Multiple foreign keys connect `posted_prompts` and `prompt_revisions`/`prompt_reviews` (`live_revision_id`, `post_id`), so PostgREST embeds must name the foreign key explicitly (e.g., `prompt_reviews!prompt_reviews_post_id_fkey`, `prompt_test_runs!prompt_test_runs_post_id_fkey`).
4. **Proxy vs Page fallback:** `/prompts/[slug]` checks `postedPromptVisibleToRequest` in `src/proxy.ts` before session refresh; if that lookup fails on an expired token, the proxy lets the request through so the page handles it via `getPostedPromptForViewer()`.
