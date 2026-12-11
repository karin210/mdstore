# Visibility & 404 Rewrites Middleware

**Source:** [`src/proxy.ts`](../../src/proxy.ts) (`promptExists`, `privatePageExists`), [`src/server/prompts/postedPromptExists.ts`](../../src/server/prompts/postedPromptExists.ts)

## Purpose

Ensures unknown `/prompts/[slug]` URLs, unpublished prompts (for non-authors/non-admins), `/prompts/[slug]/review`, and `/reviews` return a **real HTTP 404 status** before streaming begins. Because [`PromptDetail`](../../src/components/prompt-detail/PromptDetail/PromptDetail.tsx), [`ReviewBody`](../../src/components/review/ReviewBody/ReviewBody.tsx), and [`ReviewQueue`](../../src/components/review/ReviewQueue/ReviewQueue.tsx) read params/session inside `<Suspense>`, calling `notFound()` inside them on a streaming response would send HTTP `200` first.

## Checks

1. **Public & viewer prompt check (`promptExists`):**
   - Runs when `section === "prompts" && slug !== undefined && more.length === 0`.
   - Checks in order:
     1. `findPromptBySlug(slug)` (in-memory catalogue).
     2. `postedPromptExists(slug)` (anonymous `createPublicSupabase()` `HEAD` count on `posted_prompts`, only seeing `status = 'approved'`).
     3. `postedPromptVisibleToRequest(slug, request)` (`createRequestSupabase(request)` using request cookies — skipped immediately if no `sb-` cookie exists).
2. **Private route check (`privatePageExists`):**
   - `/prompts/[slug]/review`: calls `postReviewVisibleToRequest(slug, request)` (RLS on `prompt_reviews` only counts rows for authors and admins).
   - `/reviews`: calls `isAdminRequest(request)` (`supabase.rpc("is_admin")`).

## Failure & Fallback Behavior

- On failure of any Supabase check (e.g., transient error or expired token before refresh), the helper returns `true` so the request passes through to the page, which performs its own check and calls `notFound()` rather than showing a false 404 on outage.
- When a check returns `false`, the proxy rewrites the URL internally to `/${locale}/_unknown-prompt`, which matches [`src/app/[locale]/[...rest]/page.tsx`](../../src/app/[locale]/[...rest]/page.tsx) and renders [`src/app/[locale]/not-found.tsx`](../../src/app/[locale]/not-found.tsx) with HTTP `404`.
