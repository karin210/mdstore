# My Prompts Route (`/my-prompts`)

**Source:** [`src/app/[locale]/my-prompts/page.tsx`](../../src/app/[locale]/my-prompts/page.tsx)  
**URL:** `/my-prompts` (`en`) or `/es/my-prompts` (`es`)

## Route Rules

- Single-block page (no `RouteIndexLayout`) showing every prompt, skill, and agent the signed-in user owns or co-authors, newest first, each with its review link and `DeletePostButton` (for posts they own).
- Wraps `MyPromptsList` in `<Suspense fallback={<SkeletonBlock height="16rem" />}>`.
- Metadata sets `robots: { index: false, follow: false }`.

## Security Constraints

- **Signed-in users only**:
  1. Proxy redirects signed-out visitors to `/login?next=/my-prompts`.
  2. `MyPromptsList` calls `require_account_profile("/my-prompts")` before loading submissions from [`src/server/prompts/mySubmissions.ts`](../../src/server/prompts/mySubmissions.ts).

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts): `my-prompts` is in `ACCOUNT_PAGES`; redirects signed-out visitors to `/login?next=/my-prompts`.

## Route Parameters

| Parameter | Type           | Description                           |
| --------- | -------------- | ------------------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from the `[locale]` segment. |

## Search Queries

None.
