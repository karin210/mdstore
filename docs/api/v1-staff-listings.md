# `GET /api/v1/staff/listings/[slug]` and `POST /api/v1/staff/listings`

**Sources:** [`src/app/api/v1/staff/listings/[slug]/route.ts`](../../src/app/api/v1/staff/listings/[slug]/route.ts), [`src/app/api/v1/staff/listings/route.ts`](../../src/app/api/v1/staff/listings/route.ts), format in [`src/lib/listingTransfer.ts`](../../src/lib/listingTransfer.ts)

## Purpose

These two endpoints copy a posted listing from one environment to another: the export reads one revision, the import posts it. The feature, the bundle and the scripts are described in [`docs/features/listing-transfer/overview.md`](../features/listing-transfer/overview.md).

## Callers

- [`scripts/staff/export-listing.ps1`](../../scripts/staff/export-listing.ps1) and [`import-listing.ps1`](../../scripts/staff/import-listing.ps1) (staff PowerShell scripts, through `mdstore-staff.ps1`)

## Authentication & Authorization

- **Authentication:** `Authorization: Bearer <Supabase access token>` (admin password sign-in).
- **Guard:** `get_staff_session` ([`src/server/staff/staffSession.ts`](../../src/server/staff/staffSession.ts)) verifies the token (`getClaims`) and calls `is_admin()`: `401` without a valid token, `403` for non-admins, `503` while Supabase isn't configured. Every query then runs as that admin through `createTokenSupabase`, so RLS still applies (admins read every post's revisions; inserts must have `author_id` = the admin).

## `GET /api/v1/staff/listings/[slug]`

- **Query:** `revision` (optional, positive integer): defaults to the newest revision. `422` if it isn't a positive integer.
- **`200 OK`** (`Cache-Control: no-store`): `ExportedListing`, made of `format`, `format_version`, `slug`, `status`, `revision`, `owner`, `kind`, `category`, `title`, `tagline`, `summary`, `meant_for`, `highlights`, `usage_steps`, `file_name`, `content`, `extra_files` (`{ path, content }[]`), `output_examples` (`{ path, url, caption }[]`, `url` being the public Storage URL), `coauthors` (usernames), `file_translations` (`{ locale: text }`) and `extra_file_translations` (`{ locale: { path: text } }`).
- **`404`:** unknown slug, or no revision with that number.

## `POST /api/v1/staff/listings`

- **Body (JSON):** `listing_import_schema`, made of the export's fields (any extra keys such as `slug` or `owner` are ignored), with `output_examples` as `{ path, caption }[]` already uploaded to the caller's own folder in the `output-examples` bucket, `coauthors`, `file_translations` and `extra_file_translations` (all three optional), and `publish` (boolean, required).
- **Processing:** `to_post_submission` → `promptPostSchema` → `create_posted_prompt` (the same insert as the upload form's `postPrompt`), then the file translations on revision 1 (`save_file_translation`), then `revalidateTag(…, { expire: 0 })` on `POSTED_PROMPTS_TAG` and the post's tag. When `publish` is true, the listing is translated in `after()` (`refresh_listing_translation` with the token client).
- **`201 Created`:** `{ slug, status: "published" | "pending", url, review_url, coauthors_not_added: string[], file_translations_not_saved: string[] }`.
- **`422`:** `{ status, message, issues }` when the body doesn't match the format, or `{ status, message, field_errors }` when the listing breaks the upload form's rules (`field_errors` maps a form field to `{ key, values }`, the guidance keys under `upload.validation`).
- **`403`:** not an admin, or the admin has no username yet.
- **Body size:** text only. Screenshots go straight to Storage because Vercel caps request bodies at 4.5 MB, and a listing's files total at most 1 MiB.
