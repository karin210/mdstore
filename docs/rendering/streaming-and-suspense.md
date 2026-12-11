# Streaming, Suspense & Status Codes

## Suspense Boundaries

Under `cacheComponents: true`, Next.js requires runtime data reads (`cookies()`, `headers()`, `connection()`, `searchParams`, dynamic `params`) to sit inside `<Suspense>` boundaries so static shells prerender cleanly:

- **Layout:** `LanguageBanner` (reads current URL/pathname) sits in `<Suspense fallback={null}>` in [`src/app/[locale]/layout.tsx`](../../src/app/[locale]/layout.tsx). `LanguageSwitcher` in [`SiteHeader`](../../src/components/shared/SiteHeader/SiteHeader.tsx) sits in `<Suspense fallback={<span aria-hidden="true" />}>`.
- **Home (`/`):** `PopularPrompts` suspends inside `FeaturedPrompts`.
- **Upload (`/upload`):** `PostPromptSection` suspends while reading session + user submissions.
- **Login (`/login`):** `LoginPanel` suspends with `LoginPanelSkeleton` while reading `?next=`, `?mode=`, `?error=`.
- **Profile (`/profile`):** `AccountDetails`, `ProfileUploads`, `UsernameSlot`, `EmailSlot` each have their own `<Suspense fallback={<SlotSkeleton />}>` while headings render immediately.
- **My Prompts (`/my-prompts`):** `MyPromptsList` suspends with `SkeletonBlock`.
- **Prompt Detail (`/prompts/[slug]`):** `PromptDetail` suspends with `PromptDetailSkeleton`; inside it, `AuthorBar` and `PromptRatings` have nested `<Suspense>` boundaries so the public listing never waits on the visitor's session.
- **Review (`/prompts/[slug]/review`), Queue (`/reviews`), Invite (`/invite/[token]`):** `ReviewBody` (`ReviewSkeleton`), `ReviewQueue` (`SkeletonBlock`), `InviteBody` (`SkeletonBlock`).

## `export const instant = false`

Routes whose parameters are never known at build time and whose shared `SiteHeader` reads the URL (`LanguageSwitcher`) opt out of static-shell validation with `export const instant = false`:

- [`src/app/[locale]/prompts/[slug]/review/page.tsx`](../../src/app/[locale]/prompts/[slug]/review/page.tsx)
- [`src/app/[locale]/invite/[token]/page.tsx`](../../src/app/[locale]/invite/[token]/page.tsx)
- [`src/app/[locale]/[...rest]/page.tsx`](../../src/app/[locale]/[...rest]/page.tsx)

## Streaming 404 Status Codes

When a page streams (`<Suspense>`), Next.js sends HTTP `200` with the fallback shell before `notFound()` executes inside the suspended child. To preserve a true HTTP `404` status for unknown slugs and unauthorized private routes (`/prompts/[slug]` unpublished, `/prompts/[slug]/review`, `/reviews`), [`src/proxy.ts`](../../src/proxy.ts) checks visibility before rendering and rewrites unauthorized/missing requests to `/${locale}/_unknown-prompt` (handled by `[...rest]/page.tsx` -> `not-found.tsx`).
