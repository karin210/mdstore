# Prompt Detail Route (`/prompts/[slug]`)

**Source:** [`src/app/[locale]/prompts/[slug]/page.tsx`](../../src/app/[locale]/prompts/[slug]/page.tsx)  
**URL:** `/prompts/[slug]` (`en`) or `/es/prompts/[slug]` (`es`)

## Route Rules

- Thin page shell that never awaits `params` directly so the `RouteIndexLayout` shell (with `get_listing_sections`) stays instant and prefetchable.
- Renders `<Suspense fallback={<PromptDetailSkeleton />}><PromptDetail params={params} /></Suspense>`.
- `PromptDetail` resolves the listing via `getPromptView(slug)` (catalogue first, then cached public post via `getPostedPrompt`), falling back to `getPostedPromptForViewer(slug)` for unpublished posts visible to authors/admins.
- Renders `AuthorBar` (inside `<Suspense>`), breadcrumb, unpublished review notice (if applicable), and `PromptListing` (header, summary, meant for, highlights, purchase card + CLI command, output examples with `OutputExampleLightbox`, `TestedModels`, `UsagePerformance`, `MarkdownFile` or paid excerpt, `PromptRatings` in `<Suspense>`, and suggested use).
- `generateMetadata()` reads only public prompts via `getPromptView(slug)`; unpublished posts receive a generic `noindex, nofollow` title so private metadata never leaks.

## Security Constraints

- Public for catalogue listings and `approved` posted prompts.
- `pending`, `rejected`, and `withdrawn` posts are hidden by RLS and return 404 to everyone except the post's authors (`post_authors`) and admins (`is_admin()`).
- Paid listings (`priceUsd > 0`) never read `fullMarkdown` into the page; only the static `excerpt` is displayed.
- Authors cannot rate their own prompt (`rate_prompt` enforces `MD403`).

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) checks `promptExists(slug, request)` (`findPromptBySlug` -> `postedPromptExists` -> `postedPromptVisibleToRequest`) before rendering. Unknown slugs and unpublished posts for unauthorized visitors are rewritten to `/${locale}/_unknown-prompt` so Next.js returns a real HTTP 404 status before streaming starts.

## Route Parameters

| Parameter | Type           | Description                                                                                               |
| --------- | -------------- | --------------------------------------------------------------------------------------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from the `[locale]` segment.                                                                     |
| `slug`    | `string`       | URL slug of the catalogue or posted prompt (`^[a-z0-9]+(-[a-z0-9]+)*$`, max 80 chars for posted prompts). |

## Search Queries

None.
