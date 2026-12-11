# Auth Confirm Route (`/auth/confirm`)

**Source:** [`src/app/[locale]/auth/confirm/route.ts`](../../src/app/[locale]/auth/confirm/route.ts)  
**URL:** `GET /auth/confirm` (`en`) or `GET /es/auth/confirm` (`es`)

## Route Rules

- Route Handler serving as the landing URL for all Supabase Auth emails (sign-up confirmation and email change confirmation).
- Supports both Supabase verification flows:
  1. `token_hash` + `type` (`verifyOtp`), where `type` must be one of `signup`, `invite`, `magiclink`, `recovery`, `email_change`, `email`.
  2. `code` (`exchangeCodeForSession`, default PKCE flow).
- On success, starts the session (setting auth cookies) and redirects to `next` in the current `[locale]`.
- On missing parameters, invalid/expired token, unconfigured Supabase, or error, logs via `logServerError("auth.confirm", ...)` (on exception) and redirects to `/login?error=confirm` in the current `[locale]`.

## Security Constraints

- `next` is sanitized via `getSafeRedirectPath()` ([`src/lib/safeRedirect.ts`](../../src/lib/safeRedirect.ts)) so the callback cannot be used as an open redirect.
- Only whitelisted `EMAIL_OTP_TYPES` are accepted for `verifyOtp`.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) runs `next-intl` locale routing and `refreshSupabaseSession()` on the path (it is not under `/api`).

## Route Parameters

| Parameter | Type           | Description                                                                     |
| --------- | -------------- | ------------------------------------------------------------------------------- |
| `locale`  | `"en" \| "es"` | Validated via `hasLocale(routing.locales, requestedLocale)` (defaults to `en`). |

## Search Queries

| Query        | Description                                                                                   |
| ------------ | --------------------------------------------------------------------------------------------- |
| `token_hash` | OTP token hash from custom Supabase email templates.                                          |
| `type`       | OTP verification type (`signup`, `invite`, `magiclink`, `recovery`, `email_change`, `email`). |
| `code`       | PKCE authorization code from default Supabase email links.                                    |
| `next`       | Optional post-verification relative redirect path (validated with `getSafeRedirectPath`).     |
