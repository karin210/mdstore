# API Overview

`mdstore` exposes a versioned HTTP surface under `src/app/api/v1/`, outside `[locale]` so [`src/proxy.ts`](../../src/proxy.ts) skips locale redirects and cookie session refresh.

## Conventions

- **One handler per purpose:** Each route file serves one resource/operation.
- **Locale:** Always English (`routing.defaultLocale`). Posted listings written in another language return their English machine translation when saved; the `/file` endpoint always returns the original `.md` file (matching `sha256` and staff test runs).
- **Error shape:** Every error response uses `{ status, message }` (with optional `requestId` on `500`, logged via [`logServerError`](../../src/server/logServerError.ts), and `issues` on `422` Zod body validation failures). Helper: `api_error()` in [`src/server/prompts/promptApi.ts`](../../src/server/prompts/promptApi.ts).
- **Caching:** No `Cache-Control` headers are emitted by `/api/v1/prompts/*` yet; underlying posted-prompt queries use `"use cache"` (`cacheLife("hours")`, tagged with `POSTED_PROMPTS_TAG` / `posted-prompt-<slug>`).

## Endpoints

| Method & Path                                | Auth                        | Purpose                                                           | Doc                                         |
| -------------------------------------------- | --------------------------- | ----------------------------------------------------------------- | ------------------------------------------- |
| `GET /api/v1/prompts`                        | None (public)               | List catalogue & approved posted prompt summaries                 | [v1-prompts-list](v1-prompts-list.md)       |
| `GET /api/v1/prompts/[slug]`                 | None (public)               | Fetch one prompt's metadata, rating, and free-file `sha256`       | [v1-prompts-detail](v1-prompts-detail.md)   |
| `GET /api/v1/prompts/[slug]/file`            | None (public, free only)    | Download a free prompt's raw `.md` file                           | [v1-prompts-file](v1-prompts-file.md)       |
| `GET /api/v1/prompts/[slug]/files/[...path]` | None (public, free only)    | Download one extra file of a free multi-file listing              | [v1-prompts-files](v1-prompts-files.md)     |
| `POST /api/v1/staff/test-runs`               | Bearer token + `is_admin()` | Publish staff test runs and tested version for a revision         | [v1-staff-test-runs](v1-staff-test-runs.md) |
| `GET /api/v1/staff/listings/[slug]`          | Bearer token + `is_admin()` | Export one revision of a post (to copy it to another environment) | [v1-staff-listings](v1-staff-listings.md)   |
| `POST /api/v1/staff/listings`                | Bearer token + `is_admin()` | Import a listing exported from another environment                | [v1-staff-listings](v1-staff-listings.md)   |

_(Note: Site-facing Route Handlers `/auth/confirm` and `/prompts/[slug]/download` live under `[locale]` and are documented in [`docs/routes/`](../routes/overview.md).)_

## External Integrations

- [Supabase](external/supabase.md)
- [Azure AI Translator](external/azure-translator.md)
