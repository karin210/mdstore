# Rendering Overview

`mdstore` uses Next.js 16 App Router with **`cacheComponents: true`** and **`partialPrefetching: true`** enabled in [`next.config.ts`](../../next.config.ts).

## Core Principles

1. **Prerendered shells + `<Suspense>` streaming:** Shared layout chrome (`SiteHeader`, `SiteFooter`) and route shells (`RouteIndexLayout`) stay static and prefetchable. Request-time reads (`cookies()`, `headers()`, `searchParams`, dynamic `params`) are pushed down into child components wrapped in `<Suspense>`.
2. **Locale via `next/root-params`:** [`src/i18n/request.ts`](../../src/i18n/request.ts) reads `locale` from `next/root-params` instead of request headers so `[locale]` pages stay prerenderable under `cacheComponents`. [`src/app/[locale]/layout.tsx`](../../src/app/[locale]/layout.tsx) exports `generateStaticParams()` for `["en", "es"]`.
3. **Public cached reads vs private session reads:** Public posted prompts use `"use cache"` with an anonymous Supabase client (`createPublicSupabase`); private/unpublished data uses uncached `createServerSupabase()` (`await connection()`).

## Rendering Mode by Route

| Route                    | Shell                             | Dynamic / Streaming Parts                                       | Notes                                                       |
| ------------------------ | --------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------- |
| `/`                      | Static                            | `PopularPrompts` (`use cache` inside `<Suspense>`)              | `title.absolute`                                            |
| `/upload`                | Static                            | `PostPromptSection` (session check inside `<Suspense>`)         | Public steps + auth-gated form                              |
| `/upload/preview`        | Static                            | `PostPreview` (client-only `BroadcastChannel`)                  | Proxy-gated to signed-in users                              |
| `/login`                 | Static                            | `LoginPanel` (reads URL query inside `<Suspense>`)              | Client tabs + Server Actions                                |
| `/profile`               | Static                            | `AccountDetails`, `ProfileUploads`, `UsernameSlot`, `EmailSlot` | Each slot suspends independently                            |
| `/my-prompts`            | Static                            | `MyPromptsList` (session read inside `<Suspense>`)              | Single block                                                |
| `/prompts/[slug]`        | Static shell + `RouteIndexLayout` | `PromptDetail`, `AuthorBar`, `PromptRatings`                    | Never awaits `params` in `page.tsx`; proxy ensures real 404 |
| `/prompts/[slug]/review` | Dynamic (`instant = false`)       | `ReviewBody` (`params` + `searchParams` + session)              | Proxy-gated 404                                             |
| `/reviews`               | Static shell                      | `ReviewQueue` (session + `is_admin()`)                          | Proxy-gated 404                                             |
| `/invite/[token]`        | Dynamic (`instant = false`)       | `InviteBody` (`params` + session)                               | No auto-join on GET                                         |
| `[...rest]`              | Dynamic (`instant = false`)       | Calls `notFound()`                                              | Renders `not-found.tsx`                                     |

## Sub-Topics

- [Client & Server Component Boundaries](client-server-boundaries.md)
- [Caching & Revalidation](caching-and-revalidation.md)
- [Streaming, Suspense & Status Codes](streaming-and-suspense.md)
