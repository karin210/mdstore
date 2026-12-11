# Root `[locale]` Layout

**Source:** [`src/app/[locale]/layout.tsx`](../../src/app/[locale]/layout.tsx)

## Route Rules

- Wraps every localized page under `src/app/[locale]/`.
- Loads Google fonts via `next/font/google`: `Bricolage_Grotesque` (`--font-bricolage`), `Geist` (`--font-geist-sans`), and `Geist_Mono` (`--font-geist-mono`).
- Imports [`src/styles/globals.css`](../../src/styles/globals.css).
- Sets the global metadata `title.template` (`%s | mdstore`) from [`src/lib/site.ts`](../../src/lib/site.ts) and declares `/favicon.ico` and `/icon.svg` from `public/`.
- Calls `generateStaticParams()` to prerender one tree per locale in `routing.locales` (`en`, `es`).
- Reads the active `locale` via `locale()` from `next/root-params` (validating with `hasLocale`, otherwise calling `notFound()`).
- Renders `NextIntlClientProvider`, `SiteHeader`, `<Suspense fallback={null}><LanguageBanner /></Suspense>`, `{children}`, and `SiteFooter`.

## Security Constraints

- No authentication required.
- Rejects unsupported `[locale]` values by invoking `notFound()`.

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) runs `next-intl` locale resolution and `refreshSupabaseSession()` on every non-API, non-static request before rendering.

## Route Parameters

| Parameter | Type           | Description                                           |
| --------- | -------------- | ----------------------------------------------------- |
| `locale`  | `"en" \| "es"` | Active UI locale (`en` unprefixed, `es` under `/es`). |

## Search Queries

None read by the layout directly.
