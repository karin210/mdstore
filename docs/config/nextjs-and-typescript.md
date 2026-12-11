# Next.js & TypeScript Settings

## Next.js Configuration ([`next.config.ts`](../../next.config.ts))

- `cacheComponents: true`: Enables `"use cache"`, `cacheTag`, `cacheLife`, and `Cache Components` partial prerendering checks.
- `partialPrefetching: true`: Enables partial prefetching for App Router shells.
- `outputFileTracingIncludes`: Explicitly bundles `./content/prompts/**/*` with:
  - `/[locale]/prompts/[slug]/download`
  - `/api/v1/prompts/[slug]`
  - `/api/v1/prompts/[slug]/file`
- Wraps config with `createNextIntlPlugin("./src/i18n/request.ts")`.

## Site Identity ([`src/lib/site.ts`](../../src/lib/site.ts))

- `siteConfig.name`: `"mdstore"`
- `siteConfig.url`: `"https://mdstore-seven.vercel.app"` (kept identical to `production_url` in [`packages/cli/src/config.ts`](../../packages/cli/src/config.ts), enforced by `packages/cli/src/config.test.ts`).
- `siteConfig.titleSeparator`: `" | "` (`titleTemplate = "%s | mdstore"`).
- `siteConfig.contactEmail`: `"hello@mdstore.dev"`
- `siteConfig.copyrightYear`: `2026` (static to keep footer prerenderable).

## TypeScript Configuration

- **Root ([`tsconfig.json`](../../tsconfig.json)):** `strict: true`, `target: "ES2017"`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `noEmit: true`, path alias `@/* -> ./src/*`, `next` TypeScript plugin enabled, excludes `node_modules` and `packages`.
- **CLI ([`packages/cli/tsconfig.json`](../../packages/cli/tsconfig.json)):** Separate ESM TypeScript project compiling `packages/cli/src/` to `packages/cli/dist/`.
