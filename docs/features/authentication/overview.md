# Feature: Authentication

Supabase Auth with email and password (`@supabase/ssr` + `@supabase/supabase-js`). When `NEXT_PUBLIC_SUPABASE_*` variables are unset, the site builds and runs in signed-out mode (actions return `notConfigured`, header shows `"Sign in"`).

## Code Map

| Piece                   | Source                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login page              | [`src/app/[locale]/login/page.tsx`](../../../src/app/[locale]/login/page.tsx), [`src/components/login/`](../../../src/components/login/LoginPanel/LoginPanel.tsx)                                                 |
| Auth actions            | [`src/server/auth/actions.ts`](../../../src/server/auth/actions.ts)                                                                                                                                               |
| Email link landing      | [`src/app/[locale]/auth/confirm/route.ts`](../../../src/app/[locale]/auth/confirm/route.ts)                                                                                                                       |
| Session refresh & proxy | [`src/proxy.ts`](../../../src/proxy.ts), [`src/server/supabase/refreshSession.ts`](../../../src/server/supabase/refreshSession.ts)                                                                                |
| Verified session reader | [`src/server/auth/getSignedInUser.ts`](../../../src/server/auth/getSignedInUser.ts)                                                                                                                               |
| Header control          | [`src/components/shared/AccountControl/AccountControl.tsx`](../../../src/components/shared/AccountControl/AccountControl.tsx)                                                                                     |
| Account changes         | [`src/server/profiles/actions.ts`](../../../src/server/profiles/actions.ts), [`src/components/profile/`](../../../src/components/profile/AccountDetails/AccountDetails.tsx)                                       |
| Validation              | [`src/lib/validation/credentials.ts`](../../../src/lib/validation/credentials.ts), [`username.ts`](../../../src/lib/validation/username.ts), [`accountChanges.ts`](../../../src/lib/validation/accountChanges.ts) |

## Sub-Features

- [Sign-Up, Sign-In & Sessions](sign-up-and-sign-in/overview.md)
- [Account Changes (`/profile`)](account-changes/overview.md)
- [Roles & Access Control](roles-and-access/overview.md)

## Not Built Yet

- Password reset ("forgot password"): `/auth/confirm` accepts `type=recovery`, but no UI requests or sets a new password.
- Resending confirmation emails.
- Social logins, magic links, MFA.
- Account deletion.
