# Home Route (`/`)

**Source:** [`src/app/[locale]/page.tsx`](../../src/app/[locale]/page.tsx)  
**URL:** `/` (`en`) or `/es` (`es`)

## Route Rules

- Landing page composed as a single Markdown-style document inside `RouteIndexLayout`, using section order from [`src/components/homepage/homeSections/homeSections.ts`](../../src/components/homepage/homeSections/homeSections.ts):
  1. `Hero`
  2. `FeaturedPrompts` (wraps `PopularPrompts` inside `<Suspense>`)
  3. `HowItWorks`
  4. `WhyMarkdown`
  5. `UploadCta`
  6. `Faq`
- Uses `title.absolute` (`"mdstore | ..."`) in `generateMetadata()` so the landing page leads with the brand name instead of using `titleTemplate`.

## Security Constraints

- Publicly accessible to all visitors.
- `PopularPrompts` queries `popular_prompts()` via the anonymous cached Supabase client ([`src/server/prompts/popularPrompts.ts`](../../src/server/prompts/popularPrompts.ts)), which enforces `status = 'approved'` so pending or rejected posts never leak into the landing page or shared cache.

## Middlewares Related to the Route

- `next-intl` middleware in [`src/proxy.ts`](../../src/proxy.ts) detects browser language on first visit, redirects if needed, and maintains the `mdstore_locale` cookie.
- `refreshSupabaseSession()` renews auth cookies if the visitor has a session.

## Route Parameters

| Parameter | Type           | Description                           |
| --------- | -------------- | ------------------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from the `[locale]` segment. |

## Search Queries

None. (Category filtering on `FeaturedPromptGrid` is client-side state.)
