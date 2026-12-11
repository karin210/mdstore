# Accessibility: Semantic Structure

- **Landmarks:** Every page renders `<header>` (`SiteHeader`), `<main>` (via `RouteIndexLayout` or page root), and `<footer>` (`SiteFooter`).
- **Navigation labeling:** [`SiteHeader`](../../src/components/shared/SiteHeader/SiteHeader.tsx) distinguishes primary links (`<nav aria-label={t("main")}>`) and the overflow/mobile menu (`<nav aria-label={t("menu")}>`). [`RouteIndex`](../../src/components/shared/RouteIndex/RouteIndex.tsx) renders `<nav aria-label={t("label")}>` with `aria-current="location"` on the active section link.
- **Section landmarks:** Page sections use `<section id="..." aria-labelledby="...">` referencing their heading.
- **Markdown heading hierarchy (`MarkdownFile`):** Renders user-submitted `.md` files with `react-markdown` + `remark-gfm`, shifting Markdown headings to `h3`–`h6` so they nest cleanly beneath the listing's `h1` (title) and `h2` (section heading) without breaking document outline.
- **Screen-reader text:** Visual-only indicators (such as the `#` outline markers or separator chevrons in `RouteIndex`) use `aria-hidden="true"`, while context phrases like `t("reading")` use `.visuallyHidden` from [`src/styles/utilities.module.css`](../../src/styles/utilities.module.css).
- **Button vs Link semantics:** `PrimaryButton` renders `<Link>` for navigation, `<a download>` for file downloads, and `<span aria-disabled="true">` when `is_inert` (in `/upload/preview`) so non-interactive preview buttons are not announced as broken links.
