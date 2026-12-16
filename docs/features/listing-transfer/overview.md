# Feature: Copying Listings Between Environments

Status: built and tested end to end on the local stack (2026-12-16): import for review and published, export, a refused listing, and non-admin, bad-token refusals. Not used against production yet.

**Sources:** [`src/app/api/v1/staff/listings/route.ts`](../../../src/app/api/v1/staff/listings/route.ts) (import), [`src/app/api/v1/staff/listings/[slug]/route.ts`](../../../src/app/api/v1/staff/listings/[slug]/route.ts) (export), [`src/lib/listingTransfer.ts`](../../../src/lib/listingTransfer.ts) (the format), [`src/server/prompts/createPostedPrompt.ts`](../../../src/server/prompts/createPostedPrompt.ts) (the insert shared with the upload form), [`src/server/staff/staffSession.ts`](../../../src/server/staff/staffSession.ts) (Bearer token + `is_admin()`), and the scripts in [`scripts/staff/`](../../../scripts/staff/): `export-listing.ps1`, `import-listing.ps1` and `mdstore-staff.ps1` (shared sign-in and helpers).

## Why

Listings are posted to a dev environment first, then to production. Without this feature every field (title, tagline, summary, highlights, screenshots and their captions…) had to be typed again on production's `/upload`.

## Product Rules

- **Staff only, no UI:** only admins can use it, from local scripts. Both endpoints answer `401` without a valid Supabase access token and `403` to anyone not in `public.admins`. Nothing on the site links to them.
- **Same rules as the upload form:** the import builds the submission the form would send (`to_post_submission`), parses it with `promptPostSchema` and posts it with `create_posted_prompt`, the function `postPrompt` uses. Lengths, categories, files, the slug and the review that opens all work as they do on `/upload`.
- **The importer owns it:** the post belongs to the admin who imports it in the target environment, with a new slug from its title (a short suffix if taken). The source's slug and owner are kept in `listing.json` only as a record.
- **Publish or review:** `-Publish` posts it live at once (`published`, no "Reviewed" badge) and translates its text after the response, as the form does. `-Review` sends it for review (`pending`).
- **What is copied:** kind, category, title, tagline, summary, meant for, highlights, suggested use, the main file and extra files, the screenshots with captions, the co-authors (by username: any the target lacks are reported, not fatal), and the reviewers' hand-made file translations (saved on revision 1 with `save_file_translation`).
- **What is not:** the machine translations of the text (redone when the post goes live), ratings, reviews and comments, and test runs and the tested version (publish them to each environment with `publish-prompt-test.ps1`).
- **Which revision:** the export takes the newest revision of the post, or `-Revision <n>`.

## The Bundle

`export-listing.ps1` writes a folder you can read and edit (and `-Zip` packs it too):

```text
<slug>.listing/
├─ listing.json              fields, and where each file below is
├─ files/<file_name>         the main file
├─ files/<path>              each extra file at its path
├─ screenshots/01.png …      the output examples (captions in listing.json)
└─ translations/<xx>/…       the reviewers' file translations, if any
```

`listing.json` has `format: "mdstore-listing"` and `format_version: 1`. The endpoints exchange the same fields as JSON with the files' text inline (`ExportedListing` and `listing_import_schema` in `src/lib/listingTransfer.ts`).

## Flow

1. **Export** (`GET /api/v1/staff/listings/[slug]?revision=`): the script signs in to the source, gets the revision as JSON and downloads each screenshot from its public URL.
2. **Import:** the script reads the bundle, checks it (UTF-8 files, PNG/JPEG/WebP screenshots up to 2 MB, at least one), signs in to the target and uploads the screenshots straight to Storage, into `<admin user id>/<random id>.<ext>` like the form does. Vercel caps request bodies at 4.5 MB, so images never go through the site.
3. It sends the listing with those paths (`POST /api/v1/staff/listings`). On `201` it prints the listing and review URLs, plus any co-authors or file translations that weren't added. On a refusal it deletes the screenshots it uploaded and lists the wrong fields with the form's guidance keys (`title: tooShort (min 3)`).

## Environments

`mdstore-staff.ps1` reads one set of variables per environment. `-Environment dev` uses `MDSTORE_DEV_API_URL`, `MDSTORE_DEV_SUPABASE_URL`, `MDSTORE_DEV_SUPABASE_KEY`, `MDSTORE_DEV_ADMIN_EMAIL` and `MDSTORE_DEV_ADMIN_PASSWORD` (optional). The email and password fall back to the unprefixed `MDSTORE_ADMIN_*`, but the URLs never do, so a named environment can't reach production by mistake. Without `-Environment`, the unprefixed variables apply (the ones `publish-prompt-test.ps1` reads), and the site defaults to production.

```powershell
pwsh scripts\staff\export-listing.ps1 -Slug form-polish -Environment dev
pwsh scripts\staff\import-listing.ps1 -Bundle .\form-polish.listing -Environment prod -Review -DryRun
pwsh scripts\staff\import-listing.ps1 -Bundle .\form-polish.listing -Environment prod -Review
```

The importing admin needs a username in the target (`403` otherwise).

## Not Built Yet

- Updating an existing post in the target (pushing a new revision) instead of creating one.
- Copying test runs and the tested version along with the listing.
