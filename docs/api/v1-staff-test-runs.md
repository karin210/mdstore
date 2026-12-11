# `POST /api/v1/staff/test-runs`

**Source:** [`src/app/api/v1/staff/test-runs/route.ts`](../../src/app/api/v1/staff/test-runs/route.ts)

## Purpose

Publishes staff-measured test runs (and optionally the tested version) for a specific prompt revision.

## Method and Path

- **Method:** `POST`
- **Path:** `/api/v1/staff/test-runs` (no dynamic segments)

## Callers

- `mdstore-tests/tools/publish-prompt-test.ps1` (staff local PowerShell publishing script)

## Authentication & Authorization

- **Authentication:** `Authorization: Bearer <Supabase access token>` header (obtained via admin password sign-in).
- **Guard / Enforcement:**
  1. Handler extracts the Bearer token and builds `createTokenSupabase(token)` ([`src/server/supabase/tokenClient.ts`](../../src/server/supabase/tokenClient.ts)).
  2. Calls `record_test_runs` RPC, which calls `require_profile()` (needs signed-in user with a `@username`, raises `MD401`/`MD428`) and `is_admin()` (raises `MD403` if not in `public.admins`).

## Request & Response Contract

- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`
- **Request Body:** Validated by `body_schema` (`z.strictObject`) in [`src/app/api/v1/staff/test-runs/route.ts`](../../src/app/api/v1/staff/test-runs/route.ts):
  - `slug`, optional `sha256` (64-hex chars) or `revision` (positive int; at least one required), optional `version` (`1` to `3` dot-separated numbers without leading zeros), and `runs` (1 to 200 `run_schema` items).
- **Success (`200 OK`):**
  ```json
  {
    "slug": "string",
    "revision_number": 1,
    "version": "3.1",
    "is_live": true,
    "inserted": 4,
    "updated": 0
  }
  ```
- **Errors:**
  - `401 Unauthorized`: missing, invalid, or expired Bearer token (`MD401`, `PGRST301`, `PGRST303`).
  - `403 Forbidden`: caller is not an admin or lacks a profile (`MD403`, `MD428`, `42501`).
  - `404 Not Found`: post slug or matching revision (`sha256` or `revision`) not found (`MD404` — forwards database error message).
  - `422 Unprocessable Entity`: malformed JSON, failed `body_schema` (includes `issues`), invalid run, invalid version, or version lower than live version (`MD422` — forwards database error message).
  - `503 Service Unavailable`: Supabase environment variables not configured (`"The site isn't connected to its database."`).
  - `500 Internal Server Error`: `{ status: 500, message, requestId }` logged via `logServerError`.

## Side Effects & Consumers

- Upserts rows into `public.prompt_test_runs` (keyed by `(revision_id, test_id)`, preserving `included`).
- Updates `prompt_revisions.version` (and `posted_prompts.version` if the revision is live).
- When `result.is_live` is `true`, calls `revalidateTag(getPostedPromptTag(body.slug), "max")` so the public listing page and `GET /api/v1/prompts/[slug]` reflect the updated test runs and version.

## Error Handling

- Maps Postgres/PostgREST SQLSTATE codes via `status_of_code` in `route.ts`.
- Never echoes secrets or raw database stack traces; logs unexpected failures with `logServerError("api POST /api/v1/staff/test-runs", error)`.
