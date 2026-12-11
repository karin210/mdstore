# Middlewares Overview

Next.js 16 uses [`src/proxy.ts`](../../src/proxy.ts) (`export async function proxy(request)`) as the single request-level middleware entry point.

## Matcher

`matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)"`

Skips `/api/*`, `/trpc/*`, Next.js internals (`_next`), Vercel internals (`_vercel`), and static files with extensions (e.g., `/favicon.ico`, `/icon.svg`, `/delete-icon.svg`).

## Execution Pipeline

```text
Incoming Request (non-API, non-static)
  │
  ▼
1. Visibility & Private-Route Gate (visibility-and-404.md)
  ├─ /prompts/[slug] not in catalogue / public / viewer-visible ──► rewrite /<locale>/_unknown-prompt (HTTP 404)
  ├─ /prompts/[slug]/review not visible to viewer               ──► rewrite /<locale>/_unknown-prompt (HTTP 404)
  └─ /reviews for non-admin                                     ──► rewrite /<locale>/_unknown-prompt (HTTP 404)
  │
  ▼
2. Locale Routing (i18n-locale-routing.md)
  └─ next-intl createMiddleware(routing)
     Detects browser locale, redirects if needed, manages `mdstore_locale` cookie
  │
  ▼
3. Supabase Session Refresh (session-refresh-and-guards.md)
  └─ refreshSupabaseSession(request, response)
     Calls getClaims(), renews auth cookies on request + response, sets anti-cache headers
  │
  ▼
4. Protected Account Page Guard (session-refresh-and-guards.md)
  └─ Path in ACCOUNT_PAGES (/profile, /my-prompts, /upload/preview) and !is_signed_in
     ──► redirect /<locale_prefix>/login?next=/<page_path>
  │
  ▼
Route Handler / Page Render
```

## Concern Files

- [Visibility & 404 Rewrites](visibility-and-404.md)
- [i18n Locale Routing](i18n-locale-routing.md)
- [Session Refresh & Account Guards](session-refresh-and-guards.md)
