# UI / UX: Visual Foundations

**Source of truth:** [`src/styles/globals.css`](../../src/styles/globals.css)

## Color System (Light & `prefers-color-scheme: dark`)

| Role                                           | Light Value           | Dark Value            | Usage                                                |
| ---------------------------------------------- | --------------------- | --------------------- | ---------------------------------------------------- |
| `--color-background`                           | `#f4f8f8`             | `#0b1719`             | Body background                                      |
| `--color-surface`                              | `#ffffff`             | `#102428`             | Elevated cards, inputs (`--color-input-bg`)          |
| `--color-primary`                              | `#31606b`             | `#7db9c5`             | Primary CTAs, active borders, brand accents          |
| `--color-primary-text`                         | `#31606b`             | `#7db9c5`             | Primary color as text (`6.5:1` light)                |
| `--color-secondary`                            | `#e2eef0`             | `#143036`             | Secondary buttons, cards, subtle sections            |
| `--color-tertiary`                             | `#c2410c`             | `#ff9466`             | Complement for warnings, helper tools, toasts        |
| `--color-chrome` / `--color-on-chrome`         | `#31606b` / `#ffffff` | `#112a30` / `#e3eff1` | Header & footer chrome band                          |
| `--color-ink` / `--color-ink-muted`            | `#0e1f23` / `#4a6168` | `#e3eff1` / `#9fb7bc` | Body & secondary text                                |
| `--color-border` / `--color-border-strong`     | `#d1dfe2` / `#6e888e` | `#25434a` / `#5f7d84` | Card borders / `3:1` form control borders            |
| `--color-error` / `--color-brand-green-strong` | `#b42318` / `#15803d` | `#ff9b8f` / `#5ee08f` | Traffic-light status (always paired with text/icons) |

## Typography

- `--font-display` (**Bricolage Grotesque**): `h1`, `h2`, `h3` headings (`line-height: 1.1`, `letter-spacing: -0.02em`, `text-wrap: balance`).
- `--font-body` (**Geist**): body copy (`line-height: 1.6`, `text-wrap: pretty`), controls, modal headings.
- `--font-code` (**Geist Mono**): file names, Markdown previews, diffs (`--line-height-code: 1.7`).
- Fluid `clamp()` scale: `--text-xs` through `--text-4xl` (`4.5rem` max landing hero title).

## Spacing, Layout & Motion

- Fluid spacing tokens: `--space-2xs` through `--space-2xl`, `--gutter`, `--content-width: min(72rem, 100% - 2 * var(--gutter))`, `--header-height: 4rem`, `--rail-width: 14rem`.
- Radii: `--radius-sm` (`0.5rem`), `--radius-md` (`0.875rem`), `--radius-lg` (`1.375rem`), `--radius-pill` (`999rem`).
- Motion: `--transition-fast: 160ms ease`, `html { scroll-behavior: smooth; scroll-padding-top: calc(var(--header-height) + var(--space-md)); }`, overridden to `auto` / `0.01ms` under `@media (prefers-reduced-motion: reduce)`.
