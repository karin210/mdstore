# Upload Preview Route (`/upload/preview`)

**Source:** [`src/app/[locale]/upload/preview/page.tsx`](../../src/app/[locale]/upload/preview/page.tsx)  
**URL:** `/upload/preview` (`en`) or `/es/upload/preview` (`es`)

## Route Rules

- Opened in a new tab from the upload form or a review's "Push a new version" form.
- Renders `RouteIndexLayout` with the listing route index (`get_listing_sections`) and `PostPreview` (a client component driven by `PostPreviewReceiver`).
- Reads no server data; receives live form state in the browser via `BroadcastChannel` and `localStorage` ([`src/lib/postPreview.ts`](../../src/lib/postPreview.ts)).
- Metadata sets `robots: { index: false, follow: false }`.

## Security Constraints

- **Signed-in users only** (enforced at the proxy layer). Because the preview reads zero server data and only reflects the user's own browser tab state, no secondary server-side session check is needed during render.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts): `upload/preview` is in `ACCOUNT_PAGES`. Signed-out visitors are redirected to `/login?next=/upload/preview` (in their active locale) after `next-intl` and `refreshSupabaseSession()`.

## Route Parameters

| Parameter | Type           | Description                           |
| --------- | -------------- | ------------------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from the `[locale]` segment. |

## Search Queries

None.
