# UI / UX: Reusable Components

Shared components live in `src/components/shared/` (plus `PromptListing` in `src/components/prompt-detail/`). Accessibility details are in [`docs/a11y/`](../a11y/overview.md).

## Button Kinds

| Component                                                                            | Kind                 | Usage & States                                                                                                                                                          |
| ------------------------------------------------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`PrimaryButton`](../../src/components/shared/PrimaryButton/PrimaryButton.tsx)       | Primary              | Conversion/download CTAs ("Browse prompts", download `.md`). Supports `size` (`small`, `default`, `large`), `download`, and `is_inert` (disabled-looking preview span). |
| [`SubmitButton`](../../src/components/shared/SubmitButton/SubmitButton.tsx)          | Primary (submit)     | Form submissions. Stays enabled while invalid; disabled + `aria-busy` only when `isBusy` (preserving width between `label` and `busyLabel`).                            |
| [`SecondaryButton`](../../src/components/shared/SecondaryButton/SecondaryButton.tsx) | Secondary            | Acquisition/supporting navigation ("Upload your prompt", "Sign in to post").                                                                                            |
| Tertiary / Interface                                                                 | Tertiary & Interface | Inline text actions ("Sign out") and icon/menu controls (`MobileMenu`, `closeFloating` X).                                                                              |

## Form, Feedback & Layout Primitives

- **Fields (`src/styles/form.module.css`):** `EmailField`, `PasswordField` (show/hide toggle & password suggestion), `UsernameField`, `HelperChunks` (live `data-state="met|missing"` checklist), `FormAlert`.
- **Route Index:** [`RouteIndexLayout`](../../src/components/shared/RouteIndexLayout/RouteIndexLayout.tsx) + [`RouteIndex`](../../src/components/shared/RouteIndex/RouteIndex.tsx) (sticky wide-screen rail + narrow-screen bottom status bar with native `popover="auto"`).
- **Modals:** [`OutputExampleLightbox`](../../src/components/prompt-detail/OutputExampleLightbox/OutputExampleLightbox.tsx) (native `<dialog>`, `showModal()`, `closeFloating` X from `modal.module.css`).
- **Lists & Destructive Actions:** `SubmissionList` + `DeletePostButton` (two-step inline confirmation), `RatingStars`, `SkeletonBlock` (Suspense fallbacks).
