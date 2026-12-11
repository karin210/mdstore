# Environment Variables

Template: [`.env.example`](../../.env.example). **Never commit or document secret values.**

## Web Application Variables

| Variable                               | Scope                              | Required                        | Default / Fallback                                                   | Reader                                                                                             |
| -------------------------------------- | ---------------------------------- | ------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Public (inlined in client bundles) | Optional (required for DB/auth) | `null` -> signed-out catalogue-only mode                             | [`src/lib/supabase/env.ts`](../../src/lib/supabase/env.ts)                                         |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public (inlined in client bundles) | Optional (required for DB/auth) | `null` -> signed-out catalogue-only mode                             | [`src/lib/supabase/env.ts`](../../src/lib/supabase/env.ts)                                         |
| `AZURE_TRANSLATOR_KEY`                 | Server-only                        | Optional                        | Translations skipped; listings stay in original language             | [`src/server/translations/translateListing.ts`](../../src/server/translations/translateListing.ts) |
| `AZURE_TRANSLATOR_REGION`              | Server-only                        | Optional                        | Translations skipped (`AZURE_TRANSLATOR_KEY` + region both required) | [`src/server/translations/translateListing.ts`](../../src/server/translations/translateListing.ts) |
| `AZURE_TRANSLATOR_ENDPOINT`            | Server-only                        | Optional                        | `https://api.cognitive.microsofttranslator.com/`                     | [`src/server/translations/translateListing.ts`](../../src/server/translations/translateListing.ts) |

## CLI & Staff Script Variables

| Variable                 | Scope                           | Required                | Default / Fallback                                    | Reader                                                           |
| ------------------------ | ------------------------------- | ----------------------- | ----------------------------------------------------- | ---------------------------------------------------------------- |
| `MDSTORE_API_URL`        | CLI & `publish-prompt-test.ps1` | Optional                | `https://mdstore-seven.vercel.app` (`production_url`) | [`packages/cli/src/config.ts`](../../packages/cli/src/config.ts) |
| `MDSTORE_SUPABASE_URL`   | `publish-prompt-test.ps1`       | Required for publishing | None (script prompts/errors)                          | `mdstore-tests/tools/publish-prompt-test.ps1`                    |
| `MDSTORE_SUPABASE_KEY`   | `publish-prompt-test.ps1`       | Required for publishing | None (publishable key)                                | `mdstore-tests/tools/publish-prompt-test.ps1`                    |
| `MDSTORE_ADMIN_EMAIL`    | `publish-prompt-test.ps1`       | Required for publishing | None                                                  | `mdstore-tests/tools/publish-prompt-test.ps1`                    |
| `MDSTORE_ADMIN_PASSWORD` | `publish-prompt-test.ps1`       | Optional                | Script prompts interactively without echoing          | `mdstore-tests/tools/publish-prompt-test.ps1`                    |

## Validation & Local Provisioning

- `getSupabaseEnv()` checks truthiness of both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, keeping `process.env.*` accesses literal for Next.js client bundle inlining.
- `translator_settings()` trims `AZURE_TRANSLATOR_KEY`, `AZURE_TRANSLATOR_REGION`, and `AZURE_TRANSLATOR_ENDPOINT`, ensuring a trailing `/`.
- Locally, copy `.env.example` to `.env.local` and fill in values from `npx supabase status` (local Docker stack) or the Supabase dashboard (**Project Settings -> API Keys**).
