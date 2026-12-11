# `GET /api/v1/prompts/[slug]/file`

**Source:** [`src/app/api/v1/prompts/[slug]/file/route.ts`](../../src/app/api/v1/prompts/[slug]/file/route.ts)  
**Shared logic:** [`src/server/prompts/promptApi.ts`](../../src/server/prompts/promptApi.ts)

## Purpose

Returns the raw original `.md` file of a free prompt as `text/markdown` for CLI installation.

## Method and Path

- **Method:** `GET`
- **Path:** `/api/v1/prompts/[slug]/file`
- **Dynamic segments:** `slug` — unique slug of the catalogue listing or approved posted prompt.

## Callers

- `mdstore` CLI (`add` and `update` commands via [`packages/cli/src/api.ts`](../../packages/cli/src/api.ts))

## Authentication & Authorization

- **Authentication:** None (public).
- **Guard / Enforcement:**
  1. `get_api_prompt_view(slug)` uses `createPublicSupabase()` (only `approved` posts and catalogue listings; always `"original"` file, never a manual translation).
  2. `isFree(prompt)` and `prompt.fullMarkdown !== null` guard ensures paid prompts are never read or returned.

## Request & Response Contract

- **Query / Body / Cookies:** None.
- **Success (`200 OK`):**
  - `Content-Type: text/markdown; charset=utf-8`
  - Body: raw UTF-8 `.md` file text (no `Content-Disposition: attachment` header, unlike `/prompts/[slug]/download`).
- **Errors (JSON):**
  - `403 Forbidden`: `{ "status": 403, "message": "This prompt is paid. Paid prompts can't be downloaded from the API yet." }`
  - `404 Not Found`: `{ "status": 404, "message": "This prompt doesn't exist." }`
  - `500 Internal Server Error`: `{ "status": 500, "message": "Something went wrong on our side. Please try again in a moment.", "requestId": "..." }`

## Side Effects & Consumers

- Read-only; no mutations.
- **File tracing:** [`next.config.ts`](../../next.config.ts) traces `./content/prompts/**/*` into this route bundle.
- **Consumers:** `packages/cli` (`add` and `update` hash the downloaded bytes and compare against `sha256` from `/api/v1/prompts/[slug]`).

## Error Handling

- Paid prompts return `403`; unknown/unpublished slugs return `404`.
- Unexpected exceptions are logged with `logServerError("api GET /api/v1/prompts/${slug}/file", error)` and return `500` with `requestId`.
