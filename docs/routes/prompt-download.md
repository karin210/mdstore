# Prompt Download Route (`/prompts/[slug]/download`)

**Source:** [`src/app/[locale]/prompts/[slug]/download/route.ts`](../../src/app/[locale]/prompts/[slug]/download/route.ts)  
**URL:** `GET /prompts/[slug]/download` (`en`) or `GET /es/prompts/[slug]/download` (`es`)

## Route Rules

- Serves a free prompt's full `.md` file as an attachment (`Content-Type: text/markdown; charset=utf-8`, `Content-Disposition: attachment; filename="<fileName>"`).
- Reads via `getPromptView(slug, locale)` (`file_choice = "reader"`): if a reviewer added a manual translation of the `.md` file for `locale`, that translated file is served; otherwise the original file is served.
- Returns JSON `{ message }` on error:
  - `404` when unknown or not publicly approved (`getPromptView` returns `null`).
  - `403` when paid (`!isFree(prompt) || prompt.fullMarkdown === null`).
  - `500` with `{ message, requestId }` on unexpected errors (`logServerError`).
- `next.config.ts` includes `./content/prompts/**/*` via `outputFileTracingIncludes` for this route.

## Security Constraints

- Only serves `approved` posted prompts and catalogue prompts (`getPromptView` uses the anonymous public client, so pending/rejected/withdrawn files cannot be downloaded even by authors or admins).
- Paid files (`priceUsd > 0`) are never read (`fullMarkdown === null`) and return `403`.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) runs `next-intl` and `refreshSupabaseSession()` (not skipped because it is not under `/api`). Note: `promptExists` only checks `section === "prompts" && slug !== undefined && more.length === 0`, so `/download` reaches the Route Handler directly.

## Route Parameters

| Parameter | Type           | Description                                                                                                                                       |
| --------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `locale`  | `"en" \| "es"` | Validated via `hasLocale(routing.locales, requestedLocale)` (defaults to `en`). Determines file translation selection and error message language. |
| `slug`    | `string`       | Prompt slug.                                                                                                                                      |

## Search Queries

None.
