# Architecture: Deployment

## Environments

- **Production site URL:** `https://mdstore-seven.vercel.app` (`siteConfig.url` in [`src/lib/site.ts`](../../src/lib/site.ts), mirrored in `production_url` in [`packages/cli/src/config.ts`](../../packages/cli/src/config.ts)).
- **Hosted database:** Supabase project (`mdstore-prod`), linked via `npx supabase link --project-ref <ref>` and updated with `npm run db:push -- --remote`.
- **Local development:** `npm run dev` on `http://localhost:3000` paired with either `.env.local` pointing to local Docker Supabase (`http://127.0.0.1:54321`) or a hosted Supabase project.

## Build & Output Tracing

- [`next.config.ts`](../../next.config.ts) specifies `outputFileTracingIncludes` for `./content/prompts/**/*` on:
  - `/[locale]/prompts/[slug]/download`
  - `/api/v1/prompts/[slug]`
  - `/api/v1/prompts/[slug]/file`
- The site builds and runs without Supabase or Azure Translator credentials (gracefully degrading to catalogue-only, untranslated, signed-out mode), allowing CI builds to run without secrets.

## CI Pipeline

[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) runs on pushes to `main` and `dev` and on all pull requests:

1. Installs Node 24 via `jdx/mise-action` (`mise.toml`).
2. `npm ci`
3. `npm run lint`
4. `npm run format:check`
5. `npm test -- --project site`
6. `npm run build`
7. `npm run cli:test`, `npm run cli:build`, and `node packages/cli/dist/cli.js --version`

## Deployment Checklist for Pending DB Changes

- Migrations in `supabase/migrations/` must be applied to `mdstore-prod` (`npm run db:push -- --remote`) before or alongside deploying app code that queries new columns/RPCs.
- Production Supabase **Site URL** and **Redirect URLs** must include `https://mdstore-seven.vercel.app/auth/confirm**` and `/es/auth/confirm**`.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `AZURE_TRANSLATOR_KEY`, and `AZURE_TRANSLATOR_REGION` must be configured in the hosting environment (e.g., Vercel Production).
