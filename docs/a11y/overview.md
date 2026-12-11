# Accessibility Overview

**Target Conformance Level:** WCAG 2.1 AA.

## Audit Tools & Commands

- **Automated lint:** `npm run lint` runs `eslint-config-next/core-web-vitals`, which includes `eslint-plugin-jsx-a11y` checks on JSX markup.
- **Manual checks required on UI changes:**
  1. Keyboard-only navigation across header menu, route index outline popover, category filter tabs, lightbox dialog, and forms.
  2. Verification that submitting an invalid form moves focus to the first invalid field.
  3. Contrast verification in both light mode and `prefers-color-scheme: dark` (design tokens in [`src/styles/globals.css`](../../src/styles/globals.css)).
  4. `prefers-reduced-motion: reduce` behavior (disables smooth scroll, transitions, animations, and hero WebGL `MarkdownField`).

## Focused Accessibility Documentation

- [Semantic Structure & Landmarks](semantic-structure.md)
- [Keyboard & Focus Behavior](keyboard-and-focus.md)
- [Forms & Validation Feedback](forms-and-validation.md)
- [Media, Contrast & Motion](media-and-contrast.md)

## Known Issues & Gaps

- No automated axe-core / Playwright accessibility suite runs in CI yet.
- Spanish (`es`) copy for the review workflow has not yet had a native-speaker accessibility/copy review.
