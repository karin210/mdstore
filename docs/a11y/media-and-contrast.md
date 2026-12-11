# Accessibility: Media, Contrast & Motion

- **Color contrast (`globals.css`):**
  - Primary brand `#31606b` achieves `6.5:1` as text on light background (`--color-primary-text`), lifted to `#7db9c5` in dark mode (`prefers-color-scheme: dark`).
  - `--color-on-primary` (`#ffffff` in light, `#0a1b1f` in dark) achieves `>= 7:1` on primary fills.
  - `--color-border-strong` (`#6e888e` light, `#5f7d84` dark) maintains `>= 3:1` contrast for form control outlines.
  - `--color-error` and `--color-brand-green-strong` meet AA text contrast on surfaces and are always paired with text or icons (never color-only status).
- **Images & Icons:**
  - Output example screenshots (`OutputExamples`, `OutputExampleLightbox`) always pass `alt` text (`example.caption || title`).
  - Decorative icons (`icons.tsx`, SVG masks like `delete-icon.svg`) use `aria-hidden="true"` when adjacent to text or inside labeled buttons (`aria-label` + `title`).
- **Reduced Motion (`prefers-reduced-motion: reduce`):**
  - [`globals.css`](../../src/styles/globals.css) sets `html { scroll-behavior: auto; }` and collapses `transition-duration` / `animation-duration` to `0.01ms !important`.
  - [`MarkdownField`](../../src/components/homepage/MarkdownField/MarkdownField.tsx) skips WebGL rendering when reduced motion is preferred.
