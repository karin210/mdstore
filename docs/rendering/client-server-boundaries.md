# Client & Server Component Boundaries

## Server-Only Isolation

- Server data loaders, Supabase clients, error logger, and translation helpers import `"server-only"` at the top of the file (`src/server/**`).
- Sensitive environment variables (`AZURE_TRANSLATOR_KEY`, `AZURE_TRANSLATOR_REGION`) are read exclusively inside `src/server/translations/translateListing.ts`.
- Paid prompt `.md` content is never passed to client components or read into a page (`getPromptView` keeps `fullMarkdown: null` when `!isFree(prompt)`).

## Client Components (`"use client"`)

Client boundaries are kept narrow and pushed to interactive leaves:

- **Chrome & Navigation:** `SiteHeader` is a Server Component, wrapping interactive leaves (`LanguageSwitcher` in `<Suspense>`, `AccountControl`, `MobileMenu`, `LanguageBanner` in `<Suspense>`).
- **Route Index:** `RouteIndexRail` and `RouteIndexStatusBar` in [`src/components/shared/RouteIndex/RouteIndex.tsx`](../../src/components/shared/RouteIndex/RouteIndex.tsx) are client components using `useActiveSection` scroll tracking and native `popover="auto"`.
- **Homepage:** `FeaturedPromptGrid` (client-side category filter tabs) and `MarkdownField` (lazy WebGL backdrop; skips WebGL when `prefers-reduced-motion: reduce` or WebGL is unavailable).
- **Prompt Detail:**
  - [`PromptListing`](../../src/components/prompt-detail/PromptListing/PromptListing.tsx) is intentionally **synchronous and server-free** (no `"use client"` required, no server imports) so it renders both on the server for `/prompts/[slug]` and inside the client-side `PostPreview` at `/upload/preview`.
  - Interactive leaves inside listings: `OutputExamples` + `OutputExampleLightbox` (native `<dialog>`), `RatingForm`, `TranslateAgainButton`.
- **Forms & Auth:** `LoginPanel`, `SignInForm`, `SignUpForm`, `PostPromptForm` + field components (`CoauthorPicker`, `PostChipField`, `PostChipListField`, `PostListField`), `Profile` change forms, `PickUsernameForm`, `DeletePostButton`.
- **Review Workspace:** `ReviewBody` (Server Component) passes loaded `ReviewPageData` to client interactive panels (`RevisionFile`, `DiffTable`, `LineThread`, `CommentForm`, `SuggestionCard`, `SuggestionBatch`, `TestRunsPanel`, `FileTranslationForm`, `DecisionForm`, `AuthorsPanel`, `WithdrawButton`, `InviteAccept`).
