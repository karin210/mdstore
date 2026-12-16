# `GET /api/v1/prompts`

**Source:** [`src/app/api/v1/prompts/route.ts`](../../src/app/api/v1/prompts/route.ts)  
**Shared logic:** [`src/server/prompts/promptApi.ts`](../../src/server/prompts/promptApi.ts)

## Purpose

Lists all catalogue and approved posted prompts as summaries, optionally filtered by a search string and category.

## Method and Path

- **Method:** `GET`
- **Path:** `/api/v1/prompts` (no dynamic segments)

## Callers

- `mdstore` CLI (`search` and `list` commands via [`packages/cli/src/api.ts`](../../packages/cli/src/api.ts))
- Public HTTP clients

## Authentication & Authorization

- **Authentication:** None (public, unauthenticated).
- **Guard / Enforcement:** `list_posted_prompts()` uses `createPublicSupabase()` (anonymous client); RLS restricts `posted_prompts` reads to `status = 'approved'`.

## Request & Response Contract

- **Query parameters** (`list_query_schema` in `route.ts`, `z.strictObject`):
  - `q` (optional): string, trimmed, max 100 chars. Matched case-insensitively against `slug`, `title`, `tagline`, `fileName`, and `author`.
  - `category` (optional): one of `promptCategories` (`"ux-ui" | "frontend" | "code-conventions" | "software-architecture" | "backend"` in [`src/data/prompts.ts`](../../src/data/prompts.ts)).
  - Unknown query parameters are rejected (`strictObject`).
- **Headers / Cookies:** None required.
- **Success (`200 OK`):**
  ```json
  {
    "prompts": [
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
        "rating": { "average": 4.5, "count": 2 }
      }
    ]
  }
  ```
  `rating` is `null` for catalogue listings or unrated posts (`count === 0`? Check `to_prompt_rating`: returns `null` when `count === 0`). Returns catalogue listings first, then up to `500` newest approved posted prompts. Never includes `.md` file content.
- **Errors:**
  - `400 Bad Request`: `{ "status": 400, "message": "The query parameters are invalid." }`
  - `500 Internal Server Error`: `{ "status": 500, "message": "Something went wrong on our side. Please try again in a moment.", "requestId": "..." }`

## Side Effects & Consumers

- Read-only; no mutations or cache invalidation.
- **Consumers:** `packages/cli` (`search`, `list`). Breaking field renames or removals break installed CLI versions.

## Error Handling

- Invalid query parameters return `400` without logging.
- Unexpected exceptions are logged with `logServerError("api GET /api/v1/prompts", error)` and return a safe `500` with `requestId`.
