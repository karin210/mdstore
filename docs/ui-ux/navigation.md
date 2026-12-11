# UI / UX: Navigation

**Sources:** [`SiteHeader.tsx`](../../src/components/shared/SiteHeader/SiteHeader.tsx), [`navLinks.ts`](../../src/components/shared/navLinks/navLinks.ts), [`MobileMenu.tsx`](../../src/components/shared/MobileMenu/MobileMenu.tsx), [`LanguageSwitcher.tsx`](../../src/components/shared/LanguageSwitcher/LanguageSwitcher.tsx), [`LanguageBanner.tsx`](../../src/components/shared/LanguageBanner/LanguageBanner.tsx), [`AccountControl.tsx`](../../src/components/shared/AccountControl/AccountControl.tsx), [`SiteFooter.tsx`](../../src/components/shared/SiteFooter/SiteFooter.tsx)

## Header & Footer

- **Header bar (`SiteHeader`):** Sticky `--header-height` (`4rem`) band in `--color-chrome`. Displays `SiteLogo`, primary `navLinks` (`in_header_bar: true`: `browse` -> `/#featured`, `upload` -> `/upload`), `LanguageSwitcher` (in `<Suspense>`), `AccountControl` ("Sign in" or "Profile" + "Sign out"), and `MobileMenu`.
- **Overflow / Mobile Menu (`MobileMenu`):** Present across screen sizes to surface overflow links (`howItWorks` -> `/#how-it-works`, `faq` -> `/#faq`) plus the **Reviews** link (`/reviews`) conditionally rendered for admins via `useIsAdmin()`.
- **Language Switching:** `LanguageSwitcher` switches between `en` and `es` preserving the current path. `LanguageBanner` renders under the header (inside `<Suspense>`) when the browser/cookie locale notice applies.
- **Footer (`SiteFooter`):** Mirrors navigation links and displays static copyright (`siteConfig.copyrightYear`) and contact (`siteConfig.contactEmail`).

## In-Page Outline (`RouteIndex`)

- Used on `/`, `/upload`, `/upload/preview`, `/prompts/[slug]`, and `/profile`.
- **Wide screens:** Sticky left/side rail (`RouteIndexRail`) highlighting the active section via `useActiveSection` (`aria-current="location"`).
- **Narrow screens:** Fixed bottom status bar (`RouteIndexStatusBar`) displaying `<file_name> › # <current_section>` and an **Outline** button opening the full section list in a native `popover="auto"`.
