# Admin Reviews Queue Route (`/reviews`)

**Source:** [`src/app/[locale]/reviews/page.tsx`](../../src/app/[locale]/reviews/page.tsx)  
**URL:** `/reviews` (`en`) or `/es/reviews` (`es`)

## Route Rules

- Displays the admin queue of reviews in progress (`open` reviews first, oldest first; then `changes_requested` reviews waiting on authors). Labels new posts vs updates to already-live posts.
- Wraps `ReviewQueue` in `<Suspense fallback={<SkeletonBlock height="12rem" />}>`.
- Metadata sets `robots: { index: false, follow: false }`.

## Security Constraints

- **Admins only (`is_admin()`).**
- Enforced at three layers:
  1. Proxy (`isAdminRequest`) rewrites non-admins and signed-out visitors to 404 (`/${locale}/_unknown-prompt`) so the route's existence is not revealed.
  2. `ReviewQueue` calls `get_review_queue()` ([`src/server/reviews/reviewQueue.ts`](../../src/server/reviews/reviewQueue.ts)), which calls `is_admin()` RPC and returns `null` -> `notFound()` if false.
  3. RLS on `prompt_reviews` only returns rows to authors and admins.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) intercepts `section === "reviews" && slug === undefined` via `privatePageExists()` -> `isAdminRequest()`, rewriting non-admins to 404.

## Route Parameters

| Parameter | Type           | Description               |
| --------- | -------------- | ------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from `[locale]`. |

## Search Queries

None.
