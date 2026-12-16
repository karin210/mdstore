# `GET /api/v1/prompts/[slug]`

**Source:** [`src/app/api/v1/prompts/[slug]/route.ts`](../../src/app/api/v1/prompts/[slug]/route.ts)  
**Shared logic:** [`src/server/prompts/promptApi.ts`](../../src/server/prompts/promptApi.ts)

## Purpose

Returns one prompt's metadata, rating, and (for free prompts) the per-request SHA-256 hash of its original `.md` file.

## Method and Path

- **Method:** `GET`
- **Path:** `/api/v1/prompts/[slug]`
- **Dynamic segments:** `slug` — unique slug of the catalogue listing or approved posted prompt.

## Callers

- `mdstore` CLI (`add`, `outdated`, `update` commands via [`packages/cli/src/api.ts`](../../packages/cli/src/api.ts))
- Public HTTP clients

## Authentication & Authorization

- **Authentication:** None (public, unauthenticated).
- **Guard / Enforcement:** Calls `get_api_prompt_view(slug)` (`getPromptView(slug, "en", "original")`), which uses `createPublicSupabase()` so only catalogue items and `approved` posted prompts are visible.

## Request & Response Contract

- **Query / Body / Cookies:** None.
- **Success (`200 OK`):** `PromptDetails` (extends `PromptSummary`):
  ```json
  {
    "slug": "string",
    "title": "string",
    "tagline": "string",
    "category": "ux-ui | frontend | code-conventions | software-architecture | backend",
    "kind": "prompt | skill | agent",
    "version": "string",
    "priceUsd": 0,
    "fileName": "string",
    "author": "string",
    "rating": { "average": 4.5, "count": 2 },
    "sha256": "hex-string-or-null",
    "worksWith": ["string"],
    "lineCount": 42,
    "context_tokens": 500
  }
  ```
  `sha256` is computed per request from the UTF-8 bytes of the original `.md` file (`sha256_hex`); it is `null` for paid prompts because their content is never read (`fullMarkdown === null`).
- **Errors:**
  - `404 Not Found`: `{ "status": 404, "message": "This prompt doesn't exist." }`
  - `500 Internal Server Error`: `{ "status": 500, "message": "Something went wrong on our side. Please try again in a moment.", "requestId": "..." }`

## Side Effects & Consumers

- Read-only; no mutations.
- **File tracing:** [`next.config.ts`](../../next.config.ts) traces `./content/prompts/**/*` into this route bundle.
- **Consumers:** `packages/cli` (`add` compares `sha256` before writing; `outdated` and `update` compare `version`).

## Error Handling

- Missing/unapproved slugs return `404`.
- Unexpected exceptions are logged with `logServerError("api GET /api/v1/prompts/${slug}", error)` and return a safe `500` with `requestId`.
