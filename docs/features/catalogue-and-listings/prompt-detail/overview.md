# Prompt Detail & Downloads

**Sources:** [`src/app/[locale]/prompts/[slug]/page.tsx`](../../../../src/app/[locale]/prompts/[slug]/page.tsx), [`src/components/prompt-detail/`](../../../../src/components/prompt-detail/PromptListing/PromptListing.tsx), [`src/app/[locale]/prompts/[slug]/download/route.ts`](../../../../src/app/[locale]/prompts/[slug]/download/route.ts)

## Listing Sections (`listingSections.ts`)

`PromptListing` renders synchronously and server-free (shared between `/prompts/[slug]` and `/upload/preview`):

1. **Header & Summary** (`title`, `tagline`, byline, `summary`)
2. **Meant for & Highlights** (technologies & bulleted highlights)
3. **Purchase / Get Card:** Free listings show version, line count, estimated context tokens (`estimate_context_tokens`), and the download link (`/prompts/[slug]/download`). The `npx mdstore add <slug>` line for `skill` and `agent` kinds is hidden (`SHOW_CLI_COMMAND = false` in `PromptListing`) until the CLI is published to npm under a free name.
4. **Output Examples:** Screenshot gallery (`OutputExamples`); clicking a thumbnail opens `OutputExampleLightbox` (native `<dialog>`).
5. **Tested With & Usage/Performance:** `TestedModels` (`TestSetups`) and `UsagePerformance` display aggregated metrics from the live revision's `included` staff test runs (`src/lib/testRuns/testRuns.ts`).
6. **The File (`MarkdownFile`):** Free listings render the full `.md` via `react-markdown` + `remark-gfm` (raw HTML escaped as text, images rendered as alt text, headings shifted to `h3`–`h6`). Paid listings show only the raw first `preview_line_count` lines (`fullMarkdown === null`).
7. **Ratings (`PromptRatings`):** Star average, count, and `RatingForm` for signed-in non-authors.
8. **Suggested Use:** Numbered usage steps.

## Author & Admin Controls (`AuthorBar`)

Visible inside `<Suspense>` to post authors and admins on `/prompts/[slug]`: links to `/prompts/[slug]/review`, shows unpublished review status notice, and provides `TranslateAgainButton` for admins.
