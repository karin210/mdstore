# Co-Author Invite Route (`/invite/[token]`)

**Source:** [`src/app/[locale]/invite/[token]/page.tsx`](../../src/app/[locale]/invite/[token]/page.tsx)  
**URL:** `/invite/[token]` (`en`) or `/es/invite/[token]` (`es`)

## Route Rules

- Landing page for a single-use co-author invite link (valid for 7 days).
- Sets `export const instant = false` (dynamic tokens cannot be prerendered and the shared header reads the URL).
- Wraps `InviteBody` in `<Suspense fallback={<SkeletonBlock height="12rem" />}>`.
- Opening the page via GET never joins the visitor automatically (protecting against link previews and prefetches):
  - Signed out: shows a link to `/login?next=/invite/[token]`.
  - Signed in without a `@username`: shows `PickUsernameForm`.
  - Signed in with a valid unused token: renders `InviteAccept` ("Join as co-author" button calling `accept_post_invite`).
  - Used, expired, or unknown tokens render corresponding status messages.
- Metadata sets `robots: { index: false, follow: false }`.

## Security Constraints

- `token` must match `INVITE_TOKEN_PATTERN` (`^[0-9a-f]{48}$` — 24 random bytes in hex); only the SHA-256 hash is stored in `post_invites`.
- `post_invites` has RLS enabled with **no policies**; only `get_post_invite` and `accept_post_invite` (`security definer`) access it, and both require a signed-in caller (`auth.uid() is not null` / `require_profile()`).

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) runs `next-intl` locale handling and `refreshSupabaseSession()`.

## Route Parameters

| Parameter | Type           | Description                    |
| --------- | -------------- | ------------------------------ |
| `locale`  | `"en" \| "es"` | Resolved from `[locale]`.      |
| `token`   | `string`       | 48-character hex invite token. |

## Search Queries

None.
