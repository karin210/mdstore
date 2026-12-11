# Profile Route (`/profile`)

**Source:** [`src/app/[locale]/profile/page.tsx`](../../src/app/[locale]/profile/page.tsx)  
**URL:** `/profile` (`en`) or `/es/profile` (`es`)

## Route Rules

- Renders inside `RouteIndexLayout` with five indexed sections (`account`, `uploads`, `username`, `email`, `password`):
  - `AccountDetails` (inside `<Suspense>`)
  - `ProfileUploads` (inside `<Suspense>` — shows the user's latest uploads and `DeletePostButton` for posts they own)
  - `UsernameSlot` (inside `<Suspense>` — `ChangeUsernameForm` or `PickUsernameForm`)
  - `EmailSlot` (inside `<Suspense>` — `ChangeEmailForm`)
  - `ChangePasswordForm`
- Headings render immediately; every session-dependent slot suspends independently.
- Metadata sets `robots: { index: false, follow: false }`.

## Security Constraints

- **Signed-in users only** (two layers):
  1. Proxy redirects signed-out visitors to `/login?next=/profile`.
  2. Server components (`AccountDetails`, `ProfileUploads`, `UsernameSlot`, `EmailSlot`) call `require_account_profile("/profile")` ([`src/server/profiles/requireAccountProfile.ts`](../../src/server/profiles/requireAccountProfile.ts)), which redirects to `/login` if the session ended between proxy and render.
- Account mutations (`set_username`, `change_username`, `change_email`, `change_password`, `delete_post`) re-verify the session on the server.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts): `profile` is in `ACCOUNT_PAGES`; redirects signed-out visitors to `/login?next=/profile`.

## Route Parameters

| Parameter | Type           | Description                           |
| --------- | -------------- | ------------------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from the `[locale]` segment. |

## Search Queries

None.
