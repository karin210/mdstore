# Naming Conventions

**Source of truth:** [`AGENTS.md`](../../AGENTS.md) (takes precedence for new and touched code) and [`CLAUDE.md`](../../CLAUDE.md).

## JavaScript & TypeScript Identifiers (`AGENTS.md`)

- **New and touched code:** Write variables, functions, parameters, object keys, and file-level constants in **`snake_case`** (e.g., `refresh_listing_translation`, `is_signed_in`, `file_choice`).
- **Components & Classes:** Use **`PascalCase`** only for React components and TypeScript classes (e.g., `PromptCard`, `PostPreviewReceiver`, `PromptPostForm`), because JSX and constructors require it.
- **Legacy `camelCase`:** Existing older `camelCase` identifiers (documented in `CLAUDE.md` from earlier phases) must **not** be renamed as an unrelated side effect of other work; apply `snake_case` to new and touched code.
- **External / system-owned names:** Preserve the external spelling for Supabase column names (`author_handle`, `live_revision_id`), RPC parameters (`p_slug`), SQLSTATE/error codes (`token_hash`, `email_change`), cookie names (`mdstore_locale`), and Next.js / library APIs (`generateMetadata`, `outputFileTracingIncludes`).

## Files, Folders & CSS Modules

- **Component folders:** Every component lives in its own `PascalCase` folder named after the component (`components/homepage/Hero/Hero.tsx`) with its CSS Module beside it (`Hero.module.css`).
- **Helper/utility folders:** Plain TypeScript modules inside `components/` use `camelCase` folders (e.g. `components/shared/navLinks/navLinks.ts`, `components/review/reviewHref/reviewHref.ts`).
- **Database migrations:** `<YYYYMMDDHHMMSS>_<snake_case_description>.sql` in `supabase/migrations/`.
- **Unit tests:** `<module>.test.ts` co-located beside the source file it tests.
