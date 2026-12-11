# Dev Tooling & CI

**Sources:** [`mise.toml`](../../mise.toml), [`eslint.config.mjs`](../../eslint.config.mjs), [`.prettierrc.json`](../../.prettierrc.json), [`.prettierignore`](../../.prettierignore), [`.gitattributes`](../../.gitattributes), [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)

## Daily Commands

Run commands through the mise-activated shell (or `mise exec -- <cmd>`) so Node 24 is used:

| Command                                    | Purpose                                                |
| ------------------------------------------ | ------------------------------------------------------ |
| `npm run dev`                              | Start Next.js dev server (`http://localhost:3000`)     |
| `npm run build`                            | Production build & TypeScript check                    |
| `npm run lint`                             | ESLint (`eslint-config-next` + Prettier compatibility) |
| `npm run format` / `format:check`          | Write / verify Prettier formatting                     |
| `npm test` / `npm run test:watch`          | Run Vitest (`site` + `cli` projects)                   |
| `npm run cli:build` / `npm run cli:test`   | Build CLI to `packages/cli/dist` / run CLI tests       |
| `npm run db:push` / `db:test` / `db:types` | Push migrations / run pgTAP / generate DB types        |

Pre-push verification: `npm run lint; npm run format:check; npm test; npm run build`.

## Tooling Choices & Traps

- **Node 24 (`mise.toml`):** Pinned across dev machines and CI (`jdx/mise-action`); `@types/node` tracks major 24.
- **ESLint 9 (`eslint.config.mjs`):** Uses `eslint-config-next/core-web-vitals` + `typescript`, with `eslint-config-prettier/flat` **last**. Stay on ESLint 9 until bundled plugins declare ESLint 10 peer support.
- **Prettier (not Biome):** Chosen to preserve Next.js ESLint rules (`printWidth: 120`, `endOfLine: "lf"`). `.prettierignore` excludes `content/prompts/` (product bytes must remain untouched), `AGENTS.md` (rewritten by `next dev`), `supabase/`, `.next/`, `next-env.d.ts`, and `database.types.ts`.
- **LF Line Endings (`.gitattributes`):** `* text=auto eol=lf` keeps LF checkouts on Windows so Prettier `endOfLine: "lf"` passes.
- **TypeScript 5:** Stay off TypeScript 7 until it exposes the JS API required by the `next` editor plugin.
- **npm workspaces:** Root Next app + `packages/cli` share root ESLint/Prettier/Vitest while keeping separate `tsconfig.json` files.
