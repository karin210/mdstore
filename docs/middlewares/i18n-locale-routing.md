# i18n Locale Routing Middleware

**Sources:** [`src/proxy.ts`](../../src/proxy.ts) (`handleLocale`), [`src/i18n/routing.ts`](../../src/i18n/routing.ts)

## Purpose

Detects the visitor's preferred language, redirects when appropriate, and rewrites unprefixed English requests internally to `/en/...` for the `[locale]` App Router segment.

## Behavior

- Configured via `createMiddleware(routing)` from `next-intl/middleware`:
  - `locales`: `["en", "es"]`
  - `defaultLocale`: `"en"`
  - `localePrefix`: `"as-needed"` (English URLs stay unprefixed like `/upload`; Spanish URLs live under `/es/upload`).
  - `localeCookie`: `{ name: "mdstore_locale", maxAge: 60 * 60 * 24 * 365 }`.
- Runs **before** `refreshSupabaseSession` and the `ACCOUNT_PAGES` redirect so that if `next-intl` redirects `/` -> `/es` or similar, the subsequent auth redirect lands on the login page in the visitor's active locale.
- Also ensures `handleLocale` headers/rewrites are preserved on the response passed into `refreshSupabaseSession`.
