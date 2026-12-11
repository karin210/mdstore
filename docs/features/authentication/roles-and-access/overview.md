# Roles & Access Control

See [`docs/architecture/security-policies.md`](../../../architecture/security-policies.md) for the defense-in-depth architecture and [`docs/database/roles-and-admin-access.md`](../../../database/roles-and-admin-access.md) for database admin setup.

## Site-Wide & Per-Post Roles

- **Site-wide:** `Visitor` (no session), `Signed-in user` (`getClaims()` verified), `Admin` (listed in `public.admins`, checked by `is_admin()`).
- **Per-post (`post_authors.role`):** `Owner` (original submitter, set by `start_post_review()`) and `Co-author` (named on upload, added by `@username`, or joined via invite link).

## Enforcement Points

1. **Proxy ([`src/proxy.ts`](../../../../src/proxy.ts)):**
   - `/prompts/[slug]/review` -> 404 unless `postReviewVisibleToRequest()`
   - `/reviews` -> 404 unless `isAdminRequest()`
   - `/prompts/[slug]` (unpublished) -> 404 unless `postedPromptVisibleToRequest()`
   - `/profile`, `/my-prompts`, `/upload/preview` -> redirect to `/login?next=...` if signed out
2. **Page Renderers:**
   - `get_review_queue()` checks `is_admin()` -> `notFound()`
   - `get_review_data()` relies on RLS -> `notFound()`
   - `require_account_profile()` redirects to `/login` if session expired mid-request
3. **Database:**
   - RLS hides unpublished posts, reviews, revisions, comments, and private ratings.
   - `security definer` RPCs enforce ownership, authorship, and admin checks, raising `MD401`, `MD403`, `MD404`, `MD409`, `MD422`, `MD428`, `MD429`.
