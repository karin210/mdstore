# External Integration: Supabase

## Purpose & Feature

Provides PostgreSQL database access (via PostgREST and RPCs), email/password Authentication, and public/authenticated file Storage (`output-examples` bucket) for user-submitted prompts, reviews, ratings, profiles, and staff test runs.

## Base URL & Clients

- **Base URL:** Configured per environment via `NEXT_PUBLIC_SUPABASE_URL` (hosted `https://<project-ref>.supabase.co`, or local `http://127.0.0.1:54321`).
- **Client libraries:** `@supabase/supabase-js` and `@supabase/ssr`.
- **Clients in codebase:**
  - [`src/lib/supabase/browserClient.ts`](../../src/lib/supabase/browserClient.ts) — browser sign-out, auth state change subscription, Storage image uploads.
  - [`src/server/supabase/serverClient.ts`](../../src/server/supabase/serverClient.ts) — request-scoped Server Component / Server Action client reading `cookies()` + `await connection()`.
  - [`src/server/supabase/publicClient.ts`](../../src/server/supabase/publicClient.ts) — cookie-free anonymous client safe for `"use cache"` functions.
  - [`src/server/supabase/requestClient.ts`](../../src/server/supabase/requestClient.ts) — read-only cookie client for `src/proxy.ts`.
  - [`src/server/supabase/tokenClient.ts`](../../src/server/supabase/tokenClient.ts) — Bearer-token client for `POST /api/v1/staff/test-runs`.

## Credential Environment Variable Names

- `NEXT_PUBLIC_SUPABASE_URL` (public)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (public publishable key; RLS enforces all access control; `service_role` is not used by the Next.js app)

## Relied-On Capabilities

- **Auth:** `signInWithPassword`, `signUp`, `updateUser`, `verifyOtp`, `exchangeCodeForSession`, `getClaims` (verified JWT claims), `signOut`, `onAuthStateChange`.
- **PostgREST:** Table selects/inserts on `posted_prompts`, `profiles`, `post_authors`, `prompt_reviews`, `prompt_revisions`, `review_comments`, `prompt_ratings`, `prompt_test_runs`.
- **RPCs:** `is_admin`, `popular_prompts`, `change_username`, `push_revision`, `add_review_comment`, `apply_suggestions`, `reject_suggestion`, `decide_review`, `withdraw_review`, `add_post_coauthor`, `remove_post_author`, `create_post_invite`, `get_post_invite`, `accept_post_invite`, `rate_prompt`, `record_test_runs`, `set_test_runs_included`, `save_listing_translations`, `save_file_translation`, `delete_post`.
- **Storage:** `output-examples` bucket (public read, authenticated insert/select/delete scoped to `<user_id>/`).

## Fallback on Failure

- When `getSupabaseEnv()` ([`src/lib/supabase/env.ts`](../../src/lib/supabase/env.ts)) returns `null`, the site builds and runs in signed-out catalogue-only mode: public posted-prompt queries return `null`/`[]`, auth/upload/review actions return `notConfigured`, and `POST /api/v1/staff/test-runs` returns `503`.
- Cached reads throw on query error so outages are never cached as empty results; proxy visibility checks fail open (`true`) so the page handles errors gracefully.

## Webhooks

None. Auth callbacks arrive via browser redirect to `/[locale]/auth/confirm`.
