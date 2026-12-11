# Session Refresh & Account Guards Middleware

**Sources:** [`src/proxy.ts`](../../src/proxy.ts), [`src/server/supabase/refreshSession.ts`](../../src/server/supabase/refreshSession.ts), [`src/server/supabase/requestClient.ts`](../../src/server/supabase/requestClient.ts)

## Purpose

1. Keeps the Supabase Auth session valid across Server Component renders (Server Components cannot mutate response cookies).
2. Redirects signed-out visitors away from account-only pages before rendering.

## Session Refresh (`refreshSupabaseSession`)

- Creates a `@supabase/ssr` server client bound to `request.cookies` and `response.cookies`.
- Calls `supabase.auth.getClaims()` immediately (nothing may run between creating the client and calling `getClaims()`).
- If Supabase renews tokens, `setAll` writes updated cookies to both `request.cookies` (so downstream Server Components read the fresh token in the same render) and `response.cookies` (for the browser), plus applies `@supabase/ssr` anti-caching headers (`headers`) so authenticated responses are never cached and served to another user.
- If `getSupabaseEnv()` returns `null`, returns `{ response, is_signed_in: false }`.

## Account Page Guard (`ACCOUNT_PAGES`)

- Protected paths (locale-stripped): `Set(["profile", "my-prompts", "upload/preview"])`.
- If `ACCOUNT_PAGES.has(page_path) && !is_signed_in`:
  - If `handleLocale` already produced a `location` redirect header, returns that locale redirect first.
  - Otherwise redirects to `/login?next=/<page_path>` (or `/es/login?next=/<page_path>` for `es`). Built manually because `next-intl`'s `getPathname()` does not run in the proxy.
- `/profile` and `/my-prompts` backstop this check with `require_account_profile()` during Server Component render in case the session ends between proxy and render.
