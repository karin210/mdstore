# Feature: Catalogue & Listings

Covers how prompts, skills, and agents are structured, ranked on the landing page, rendered on `/prompts/[slug]`, and downloaded.

## Listing Sources, Kinds & Versions

- **Two sources:**
  1. **Curated catalogue** (`featuredPrompts` in [`src/data/prompts.ts`](../../../src/data/prompts.ts), currently empty; full files would live in `content/prompts/` and copy in `src/i18n/locales/*/prompts.json`).
  2. **Posted prompts** (`public.posted_prompts` in Supabase, user-submitted via `/upload`; currently all free).
- **Kinds (`prompt_kinds`):** `"prompt"` (copied/downloaded), `"skill"` (installed by CLI into agent skills folder), `"agent"` (subagent definition, installed by CLI into agent folder).
- **Categories (`promptCategories`):** `"ux-ui"`, `"frontend"`, `"code-conventions"`, `"software-architecture"`, `"backend"`.
- **Versions:** 1 to 3 dot-separated numbers (e.g., `"1"`, `"3.1"`). Posted prompts start at `"1"` and adopt the version published with staff test runs (`record_test_runs`); a public post's version never decreases.

## Sub-Features

- [Homepage & Popular Prompts](homepage/overview.md)
- [Prompt Detail & Downloads](prompt-detail/overview.md)
