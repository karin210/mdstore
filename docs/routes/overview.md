# Routes Overview

Every page and route handler for the web application lives under `src/app/[locale]/` (localized pages and route handlers) or `src/app/api/v1/` (the unlocalized JSON API, documented under [`docs/api/`](../api/overview.md)).

## Locale Routing Rules

- **Supported locales:** `en` (default) and `es`, configured in [`src/i18n/routing.ts`](../../src/i18n/routing.ts).
- **Prefix strategy (`as-needed`):** English routes have no prefix (`/`, `/upload`, `/prompts/global`), while Spanish routes live under `/es` (`/es`, `/es/upload`, `/es/prompts/global`).
- **Pathnames:** Both locales share identical path segments.
- **Locale cookie:** `mdstore_locale` (1-year `maxAge`), managed by the `next-intl` handler in [`src/proxy.ts`](../../src/proxy.ts).

## Route Inventory

| Route                      | Source                                                                                                         | Access                                                        | Doc                                   |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------- |
| `[locale]` layout          | [`src/app/[locale]/layout.tsx`](../../src/app/[locale]/layout.tsx)                                             | Public                                                        | [layout](layout.md)                   |
| `/`                        | [`src/app/[locale]/page.tsx`](../../src/app/[locale]/page.tsx)                                                 | Public                                                        | [home](home.md)                       |
| `/upload`                  | [`src/app/[locale]/upload/page.tsx`](../../src/app/[locale]/upload/page.tsx)                                   | Public view; form requires session                            | [upload](upload.md)                   |
| `/upload/preview`          | [`src/app/[locale]/upload/preview/page.tsx`](../../src/app/[locale]/upload/preview/page.tsx)                   | Signed-in only (proxy redirect)                               | [upload-preview](upload-preview.md)   |
| `/login`                   | [`src/app/[locale]/login/page.tsx`](../../src/app/[locale]/login/page.tsx)                                     | Public                                                        | [login](login.md)                     |
| `/auth/confirm`            | [`src/app/[locale]/auth/confirm/route.ts`](../../src/app/[locale]/auth/confirm/route.ts)                       | Public OTP/PKCE callback                                      | [auth-confirm](auth-confirm.md)       |
| `/profile`                 | [`src/app/[locale]/profile/page.tsx`](../../src/app/[locale]/profile/page.tsx)                                 | Signed-in only                                                | [profile](profile.md)                 |
| `/my-prompts`              | [`src/app/[locale]/my-prompts/page.tsx`](../../src/app/[locale]/my-prompts/page.tsx)                           | Signed-in only                                                | [my-prompts](my-prompts.md)           |
| `/prompts/[slug]`          | [`src/app/[locale]/prompts/[slug]/page.tsx`](../../src/app/[locale]/prompts/[slug]/page.tsx)                   | Public if approved/catalogue; authors + admins if unpublished | [prompt-detail](prompt-detail.md)     |
| `/prompts/[slug]/download` | [`src/app/[locale]/prompts/[slug]/download/route.ts`](../../src/app/[locale]/prompts/[slug]/download/route.ts) | Public for free approved/catalogue prompts                    | [prompt-download](prompt-download.md) |
| `/prompts/[slug]/review`   | [`src/app/[locale]/prompts/[slug]/review/page.tsx`](../../src/app/[locale]/prompts/[slug]/review/page.tsx)     | Post authors + admins only                                    | [prompt-review](prompt-review.md)     |
| `/reviews`                 | [`src/app/[locale]/reviews/page.tsx`](../../src/app/[locale]/reviews/page.tsx)                                 | Admins only                                                   | [reviews](reviews.md)                 |
| `/invite/[token]`          | [`src/app/[locale]/invite/[token]/page.tsx`](../../src/app/[locale]/invite/[token]/page.tsx)                   | Anyone with token (must sign in to accept)                    | [invite](invite.md)                   |
| Unmatched / 404            | [`src/app/[locale]/not-found.tsx`](../../src/app/[locale]/not-found.tsx)                                       | Public                                                        | [not-found](not-found.md)             |
