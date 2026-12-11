# Configuration Overview

## Configuration Sources

1. **Environment variables:** `.env.local` (local overrides, gitignored), `.env` (gitignored), `.env.example` (documented template), and hosting platform environment variables (e.g., Vercel Production).
2. **Next.js & Build config:** [`next.config.ts`](../../next.config.ts), [`tsconfig.json`](../../tsconfig.json), [`packages/cli/tsconfig.json`](../../packages/cli/tsconfig.json).
3. **App identity & constants:** [`src/lib/site.ts`](../../src/lib/site.ts), [`packages/cli/src/config.ts`](../../packages/cli/src/config.ts).
4. **Internationalization:** [`src/i18n/routing.ts`](../../src/i18n/routing.ts), [`src/i18n/request.ts`](../../src/i18n/request.ts), [`src/i18n/messages.ts`](../../src/i18n/messages.ts).
5. **Tooling & Local Stack:** [`mise.toml`](../../mise.toml), [`supabase/config.toml`](../../supabase/config.toml), [`vitest.config.mts`](../../vitest.config.mts), [`eslint.config.mjs`](../../eslint.config.mjs), [`.prettierrc.json`](../../.prettierrc.json), [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).

## Supported Environments & Precedence

- **Local Development (`npm run dev`):** Next.js loads `.env.local` over `.env`. Can point to local Docker Supabase (`http://127.0.0.1:54321`) or hosted Supabase, or omit env vars to run signed-out/catalogue-only.
- **CI (`.github/workflows/ci.yml`):** Runs without `.env.local` or secrets; `getSupabaseEnv()` and `translations_configured()` return `null`/`false` so lint, tests, and `next build` succeed.
- **Production:** Hosted environment variables (Vercel Production) provide `NEXT_PUBLIC_SUPABASE_*` and `AZURE_TRANSLATOR_*`.

## Sub-Topics

- [Environment Variables](environment-variables.md)
- [Next.js & TypeScript Settings](nextjs-and-typescript.md)
- [i18n Configuration](i18n.md)
- [Supabase CLI & CI Configuration](supabase-and-ci.md)
