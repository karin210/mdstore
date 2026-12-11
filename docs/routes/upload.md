# Upload Route (`/upload`)

**Source:** [`src/app/[locale]/upload/page.tsx`](../../src/app/[locale]/upload/page.tsx)  
**URL:** `/upload` (`en`) or `/es/upload` (`es`)

## Route Rules

- Renders inside `RouteIndexLayout` with four indexed sections (`intro`, `listing-tips`, `steps`, `post-prompt`):
  1. `UploadHero`
  2. `UploadListingTips`
  3. `UploadSteps`
  4. `PostPromptSection`
- `PostPromptSection` checks the signed-in session inside `<Suspense>`:
  - When signed out, shows a prompt to sign in (`SecondaryButton` to `/login?next=/upload`) instead of the form.
  - When signed in without a `@username`, renders `PickUsernameForm`.
  - When signed in with a profile, renders `PostPromptForm` (with `CoauthorPicker`, output example image uploader, and "Preview listing" trigger) plus `SubmissionList` ("Your submissions").

## Security Constraints

- Page itself is publicly viewable so visitors can read the steps and guidelines.
- Form submission calls [`postPrompt`](../server-actions/post-prompt.md), which re-checks the verified session (`get_signed_in_profile()`), enforces username presence, validates via `promptPostSchema`, and inserts into `posted_prompts` under RLS (`auth.uid() = author_id`, `status = 'pending'`).
- Output example screenshots are uploaded directly by the browser into the `output-examples` Storage bucket under `<user_id>/<uuid>.<ext>`.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) runs `next-intl` locale handling and `refreshSupabaseSession()`. Not in `ACCOUNT_PAGES`, so signed-out users are not redirected.

## Route Parameters

| Parameter | Type           | Description                           |
| --------- | -------------- | ------------------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from the `[locale]` segment. |

## Search Queries

None.
