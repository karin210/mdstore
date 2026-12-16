# Architecture: High-Level Security Policies

## Defense-in-Depth Layers

Access control is enforced across up to three layers, with **PostgreSQL RLS and `security definer` RPCs** as the authoritative boundary:

1. **Proxy ([`src/proxy.ts`](../../src/proxy.ts)):**
   - Rewrites unauthorized `/prompts/[slug]` (unpublished), `/prompts/[slug]/review`, and `/reviews` requests to 404 before rendering so private routes and pending slugs never leak existence or HTTP 200 streaming headers.
   - Redirects signed-out requests on `ACCOUNT_PAGES` (`/profile`, `/my-prompts`, `/upload/preview`) to `/login`.
2. **Server Components, Server Actions & API Handlers:**
   - Verify authentication via `getSignedInUser()` (`supabase.auth.getClaims()`, signature-verified JWT claims—never trusting raw session cookies).
   - Validate all inputs with Zod schemas shared from `src/lib/validation/`.
   - Sanitize all post-login / confirmation redirects with `getSafeRedirectPath()` (same-site relative single-slash paths only; prevents open redirects).
   - Never read paid `.md` files (`priceUsd > 0`) into pages, API metadata, or download endpoints (`fullMarkdown === null`).
3. **Database (Supabase PostgreSQL):**
   - RLS enabled on every `public.*` table; write policies are intentionally omitted on review/rating/admin/invite/test-run tables so all writes pass through `security definer` functions (`set search_path = ''`) that verify caller identity (`auth.uid()`, `is_post_author`, `is_post_owner`, `is_admin`).
   - `public.admins` and `public.post_invites` have RLS enabled with **no policies**, blocking all direct PostgREST access. Invite tokens are stored solely as SHA-256 hashes.
   - `output-examples` Storage bucket restricts authenticated inserts/reads/deletes to the caller's own `<user_id>/` prefix.

## Role Matrix

| Role               | Identification                        | Capabilities                                                                                                                                                                                                                                                                                                           |
| ------------------ | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Visitor**        | No valid session                      | Browse approved prompts, download/CLI-install free prompts, use public JSON API.                                                                                                                                                                                                                                       |
| **Signed-in user** | Verified JWT via `getClaims()`        | All visitor actions + upload prompts, preview uploads, `/profile`, `/my-prompts`, search usernames, rate others' approved prompts.                                                                                                                                                                                     |
| **Co-author**      | `post_authors.role = 'coauthor'`      | View post's unpublished page & reviews, push revisions, comment/suggest lines, accept/reject suggestions, view test runs, leave post.                                                                                                                                                                                  |
| **Owner**          | `post_authors.role = 'owner'`         | All co-author actions + add/remove co-authors, create invite links, withdraw active review, delete post.                                                                                                                                                                                                               |
| **Admin**          | Row in `public.admins` (`is_admin()`) | View `/reviews` queue, view all posts/reviews/runs, approve/request-changes/reject reviews, comment/suggest, publish test runs, toggle `included` test runs, export and import listings between environments (`/api/v1/staff/listings`), trigger listing re-translation, manage file translations, rate others' posts. |

## Caching & Error Safety

- Cached functions (`"use cache"`) use `createPublicSupabase()` (anonymous, cookie-free) and never cache pending rows or user-specific state.
- Unexpected server failures are logged with `logServerError(context, error)` and expose only an opaque `requestId` and generic safe message to callers.
- Secret credentials (`AZURE_TRANSLATOR_KEY`, `AZURE_TRANSLATOR_REGION`) remain strictly server-only.
