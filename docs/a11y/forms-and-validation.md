# Accessibility: Forms & Validation Feedback

- **Keep submit buttons enabled (`SubmitButton`):** [`SubmitButton.tsx`](../../src/components/shared/SubmitButton/SubmitButton.tsx) remains enabled while fields are invalid so keyboard and screen-reader users can trigger validation and be guided to errors; it is disabled (`disabled={isBusy}`) and marked `aria-busy={isBusy}` only while a request is in flight, preserving button width so layout does not jump.
- **Inline guidance & error alerts:**
  - Shared form field classes in [`src/styles/form.module.css`](../../src/styles/form.module.css) pair `<label>`, `<input>`, `.hint`, and `.guidance`.
  - [`FormAlert`](../../src/components/shared/FormAlert/FormAlert.tsx) announces server/form-level failures and confirmation notices.
  - [`HelperChunks`](../../src/components/shared/HelperChunks/HelperChunks.tsx) communicates live password/email requirements via `data-state="met" | "missing"` (always paired with text/checklist copy, never color alone).
- **Two-step destructive confirmations:** `DeletePostButton`, `WithdrawButton`, and `AuthorsPanel` co-author removal use inline two-step confirmation buttons instead of `window.confirm()`, keeping focus and styling consistent and accessible.
