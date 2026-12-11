# Unit Tests (Vitest)

**Config:** [`vitest.config.mts`](../../vitest.config.mts)

## Setup & Projects

- Runs in the `node` environment (`environment: "node"`) across two projects:
  - `site`: `src/**/*.test.ts` (uses Vite 8 built-in `resolve.tsconfigPaths: true` for `@/*` imports).
  - `cli`: `packages/cli/src/**/*.test.ts` (relative imports only).
- Components are not currently unit-tested with Vitest; adding React component tests requires `// @vitest-environment jsdom` plus `jsdom` and `@testing-library/react`.

## Coverage & Key Assertions

- **Validation & Security:** `credentials.test.ts`, `username.test.ts`, `accountChanges.test.ts`, `promptPost.test.ts`, `safeRedirect.test.ts`, `slugify.test.ts` ensure client helper chunks and Zod server schemas agree identically and reject open redirects, oversized payloads, and invalid slugs.
- **Cross-Workspace Drift Guards:**
  - `packages/cli/src/config.test.ts` fails if `production_url` diverges from `siteConfig.url`.
  - `packages/cli/src/kinds.test.ts` fails if CLI `kinds` diverges from `prompt_kinds`.
  - `src/lib/estimateContextTokens.test.ts` ensures catalogue token estimates stay aligned with files.
- **CLI Safety (`install.test.ts`, `paths.test.ts`, `hash.test.ts`):** Uses temp directories and mocked API/prompt callbacks to verify SHA-256 verification, symlink root containment, paid prompt refusal, and overwrite protection.
- **Review & Translations:** `diffLines.test.ts`, `reviewView.test.ts`, `suggestions.test.ts`, `listingTranslations.test.ts`, `fileTranslations.test.ts`, `translatorMarkup.test.ts`.
