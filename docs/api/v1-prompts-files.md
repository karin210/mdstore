# `GET /api/v1/prompts/[slug]/files/[...path]`

**Source:** [`src/app/api/v1/prompts/[slug]/files/[...path]/route.ts`](../../src/app/api/v1/prompts/[slug]/files/[...path]/route.ts)  
**Shared logic:** [`src/server/prompts/promptApi.ts`](../../src/server/prompts/promptApi.ts)

## Purpose

Returns one extra file of a free multi-file listing (see [Multi-File Listings](../features/multi-file-listings/overview.md)) as `text/markdown`, for the CLI. The paths come from `extraFiles` in [`GET /api/v1/prompts/[slug]`](v1-prompts-detail.md).

## Request & Response Contract

- **Path:** `/api/v1/prompts/<slug>/files/<path>`, e.g. `/api/v1/prompts/forms/files/references/fields.md`.
- **Success (`200 OK`):** the file's original text (never a reviewer's translation); its SHA-256 matches the one in `extraFiles`.
- **Errors (JSON `{ status, message }`):** `403` for a paid prompt, `404` for an unknown slug or a path the listing doesn't have, `500` on a server error.
