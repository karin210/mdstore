# Not Found / Catch-All Route (404)

**Sources:**

- [`src/app/[locale]/not-found.tsx`](../../src/app/[locale]/not-found.tsx)
- [`src/app/[locale]/[...rest]/page.tsx`](../../src/app/[locale]/[...rest]/page.tsx)

## Route Rules

- `not-found.tsx` renders the branded `404.md` card with a link back to `/`.
- `[...rest]/page.tsx` is a catch-all under `[locale]` that unconditionally invokes `notFound()`. Without `[...rest]/page.tsx`, Next.js would show its default unbranded 404 because the root layout lives inside `[locale]`.
- `[...rest]/page.tsx` sets `export const instant = false` so `next dev` does not attempt to validate a static shell for URLs that always throw `notFound()`.

## Security Constraints

- Used intentionally as the uniform response for unknown URLs, unpublished `/prompts/[slug]` pages (for non-authors/non-admins), `/prompts/[slug]/review` (for non-authors/non-admins), and `/reviews` (for non-admins) so private resource existence does not leak.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) rewrites unknown or unauthorized `/prompts/[slug]`, `/prompts/[slug]/review`, and `/reviews` requests to `/${locale}/_unknown-prompt`, which hits `[...rest]/page.tsx` -> `not-found.tsx` with a real HTTP `404` status (avoiding the HTTP `200` status quirk of streaming `Suspense` `notFound()`).

## Route Parameters

| Parameter | Type           | Description                                                                |
| --------- | -------------- | -------------------------------------------------------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from `[locale]`.                                                  |
| `rest`    | `string[]`     | Unmatched path segments (including `_unknown-prompt` from proxy rewrites). |

## Search Queries

None.
