# Accessibility: Keyboard & Focus Behavior

- **Global focus ring:** [`src/styles/globals.css`](../../src/styles/globals.css) defines `:focus-visible { outline: 0.1875rem solid var(--color-focus); outline-offset: 0.1875rem; }`.
- **Native modal dialog (`OutputExampleLightbox`):**
  - Uses native `<dialog>` opened with `dialog.showModal()` ([`OutputExampleLightbox.tsx`](../../src/components/prompt-detail/OutputExampleLightbox/OutputExampleLightbox.tsx)).
  - Browser natively traps focus inside the dialog, supports `Escape` to close, locks background scroll, and restores focus to the triggering thumbnail on close.
  - Close button (`modal_styles.closeFloating`) is placed **first** in DOM order so it receives initial focus.
  - `ArrowLeft` / `ArrowRight` keys navigate between screenshots (wrapping around), and backdrop click closes the dialog (tracking `onPointerDown` target so text-selection drags ending on the backdrop do not close it accidentally).
- **Native popover (`RouteIndexStatusBar`):**
  - Uses HTML `popover="auto"` with `popoverTarget` / `popoverTargetAction="hide"`, supporting `Escape` and outside-click dismissal natively.
- **Form submission focus:** Client form classes (`BaseForm`, `PromptPostForm`, `credentialForms`) focus the first invalid input/field when validation fails on submit.
- **Category filters (`FeaturedPromptGrid`):** Use `aria-pressed` state attributes rather than visual-only classes.
