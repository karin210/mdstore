# Homepage & Popular Prompts

**Sources:** [`src/app/[locale]/page.tsx`](../../../../src/app/[locale]/page.tsx), [`src/components/homepage/`](../../../../src/components/homepage/homeSections/homeSections.ts), [`src/server/prompts/popularPrompts.ts`](../../../../src/server/prompts/popularPrompts.ts)

## Sections

The landing page renders inside `RouteIndexLayout` (`home.md`) as six sections:

1. `Hero` (with lazy WebGL `MarkdownField` backdrop)
2. `FeaturedPrompts` (wraps `PopularPrompts` in `<Suspense>` -> `FeaturedPromptGrid`)
3. `HowItWorks`
4. `WhyMarkdown`
5. `UploadCta`
6. `Faq`

## Popular Prompts Ranking

- `list_popular_prompts(locale)` calls `public.popular_prompts(p_limit: 6)` inside `"use cache"` (`POSTED_PROMPTS_TAG`, `cacheLife("hours")`).
- **Ranking order:** Approved posts sorted by exact average stars (`rating_sum / rating_count`) descending, then `created_at` descending for ties and unrated posts.
- `FeaturedPromptGrid` provides client-side category filtering using `aria-pressed` attributes: `all`, then only the categories (in `promptCategories` order) that at least one card has.
- Card copy (`title`, `summary`) uses the reader's saved machine translation when available.
