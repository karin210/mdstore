# Styling & CSS Modules

**Sources:** [`src/styles/globals.css`](../../src/styles/globals.css), [`CLAUDE.md`](../../CLAUDE.md)

## Isolation & Layering

- **No CSS framework:** Tailwind was removed; only an adapted preflight reset remains inside `@layer reset` at the top of `globals.css`. Because it is layered, every unlayered rule in `globals.css` and in CSS Modules overrides it regardless of specificity.
- **`globals.css` contains zero classes:** It defines `:root` design tokens (light + `prefers-color-scheme: dark`), element defaults, `:focus-visible`, `prefers-reduced-motion`, and `[data-state="met"|"missing"]`.
- **Component CSS Modules:** Co-located beside the component (`Hero/Hero.module.css`). No feature-level `shared/` CSS folders are allowed.
- **Shared CSS Modules (`src/styles/`):** Cross-feature styles (`form.module.css`, `modal.module.css`, `review.module.css`, `reviewPage.module.css`, `section.module.css`, `utilities.module.css`) are imported via `@/styles/<name>.module.css`.

## Token & Attribute Rules

- **Never use raw hex values in components:** Reference semantic `--color-*`, `--text-*`, `--space-*`, and `--radius-*` tokens from `globals.css`. The only allowed hardcoded colors are in `public/icon.svg` (favicons cannot read CSS custom properties).
- **Spacing:** Separate sections using `gap` on `<main>` (`RouteIndexLayout`) rather than margins.
- **Behavioural state via attributes:** Represent interactive state with HTML/ARIA attributes (`aria-pressed`, `aria-busy`, `aria-current`, `data-size`, `data-state`, `data-token`, `data-level`) instead of toggle CSS classes.
