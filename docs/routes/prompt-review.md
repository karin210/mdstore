# Prompt Review Route (`/prompts/[slug]/review`)

**Source:** [`src/app/[locale]/prompts/[slug]/review/page.tsx`](../../src/app/[locale]/prompts/[slug]/review/page.tsx)  
**URL:** `/prompts/[slug]/review` (`en`) or `/es/prompts/[slug]/review` (`es`)

## Route Rules

- Pull-request-style review workspace for a posted prompt.
- Sets `export const instant = false` because slugs are dynamic and the shared `SiteHeader` reads the URL, opting out of static-shell validation.
- Wraps `ReviewBody` in `<Suspense fallback={<ReviewSkeleton />}>`, passing `params` and `searchParams`.
- `ReviewBody` loads `get_review_data(slug)` ([`src/server/reviews/reviewData.ts`](../../src/server/reviews/reviewData.ts)); if `null`, calls `notFound()`.
- Tabs rendered inside `ReviewBody`: `conversation`, `file`, `changes`, `tests`, `revise`.
- Metadata sets `robots: { index: false, follow: false }`.

## Security Constraints

- **Post authors (`owner` or `coauthor`) and admins (`is_admin()`) only.**
- Enforced at three layers:
  1. Proxy (`postReviewVisibleToRequest`) rewrites unauthorized visitors to 404 before render.
  2. Server loader (`get_review_data`) relies on RLS on `posted_prompts`, `prompt_reviews`, `prompt_revisions`, `review_comments`, `prompt_test_runs`, and `post_authors`; returns `null` -> `notFound()` if hidden.
  3. All mutations go through `security definer` RPCs via [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- Closed reviews (`approved`, `rejected`, `withdrawn`) are read-only; admins only see `DecisionForm`, `FileTranslationForm`, and `TestRunsPanel` inclusion controls; only authors push revisions or answer suggestions; only the owner manages co-authors or withdraws a review.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) intercepts `section === "prompts" && more[0] === "review"` via `privatePageExists()` -> `postReviewVisibleToRequest()`, rewriting unauthorized requests to `/${locale}/_unknown-prompt` (real HTTP 404).

## Route Parameters

| Parameter | Type           | Description               |
| --------- | -------------- | ------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from `[locale]`. |
| `slug`    | `string`       | Posted prompt slug.       |

## Search Queries

| Query      | Values                                                         | Default                                | Purpose                                                                              |
| ---------- | -------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------ |
| `review`   | Integer (`>= 1`)                                               | Latest review of the post              | Selects which review number to inspect.                                              |
| `tab`      | `"conversation" \| "file" \| "changes" \| "tests" \| "revise"` | `"conversation"`                       | Selects the active tab in `ReviewBody`.                                              |
| `revision` | Integer (`>= 1`)                                               | Latest revision of the selected review | Selects the revision shown in `RevisionFile`, `RevisionChanges`, or `TestRunsPanel`. |
