# Architecture: Stack

## Web Application

- **Framework:** Next.js `16.4.5` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`) with React `19.3.0` and TypeScript 5 (`strict: true`).
- **Internationalization:** `next-intl` `4.14.9` (`en` default unprefixed, `es` under `/es`), reading locale from `next/root-params`.
- **Styling:** Component-scoped CSS Modules (`*.module.css`) + shared module sheets in `src/styles/` + global design tokens and `@layer reset` in [`src/styles/globals.css`](../../src/styles/globals.css). No CSS framework.
- **Fonts:** `Bricolage_Grotesque`, `Geist`, and `Geist_Mono` via `next/font/google`.
- **Markdown Rendering:** `react-markdown` `10.1.0` + `remark-gfm` `4.0.1` (disables raw HTML, renders images as alt text, shifts headings to `h3`–`h6`).
- **Validation:** `zod` `^4.6.7` schemas shared between client form classes (`src/lib/forms/`) and Server Actions / API handlers.

## Backend, Data & Integrations

- **Database, Auth & Storage:** Supabase (`@supabase/ssr` `^0.12.7`, `@supabase/supabase-js` `^2.119.0`) backed by PostgreSQL 17 with raw SQL migrations, `security definer` RPCs, row-level security (RLS), and Storage bucket `output-examples`. No ORM.
- **Listing Translations:** Azure AI Translator REST API v3.0 called with plain server-side `fetch` (`src/server/translations/translateListing.ts`). Optional; falls back cleanly if unconfigured.

## CLI Workspace (`packages/cli`)

- **Package:** `mdstore` in [`packages/cli`](../../packages/cli/package.json), ESM TypeScript compiled with `tsc` to `dist/`, targeting Node `>=24` with **zero runtime dependencies**.
- **Exclusion:** Excluded in root [`tsconfig.json`](../../tsconfig.json) so Next.js ignores it, while root ESLint, Prettier, and Vitest cover it.

## Tooling & Runtime

- **Runtime:** Node 24 pinned in [`mise.toml`](../../mise.toml).
- **Linting & Formatting:** ESLint 9 (`eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`, `eslint-config-prettier/flat`) and Prettier 3.
- **Testing:** Vitest 5 (`site` and `cli` projects) + pgTAP (`supabase test db`).
