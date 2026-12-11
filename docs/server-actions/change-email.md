# Server Action: `change_email`

- **Purpose & Source:** Requests an email address change for the signed-in user via Supabase Auth confirmation links. Defined in [`src/server/profiles/actions.ts`](../../src/server/profiles/actions.ts).
- **Called From:** [`ChangeEmailForm`](../../src/components/profile/ChangeEmailForm/ChangeEmailForm.tsx) on `/profile`.
- **Input Schema & Validation:** `change_email_schema` in [`src/lib/validation/accountChanges.ts`](../../src/lib/validation/accountChanges.ts) and locale validation via `hasLocale(routing.locales, locale_raw)`.
- **Auth & Authorization:** Calls `getSignedInUser()`; rejects unauthenticated callers and rejects changing to the same email (`sameEmail`).
- **Side Effects:** Calls `supabase.auth.updateUser({ email }, { emailRedirectTo: "<origin>/<locale>/auth/confirm?next=/profile" })`, sending verification email(s). The account email does not change until the link is opened.
- **Result & Error Behavior:** Returns `{ status: "checkEmail", email }`, `{ status: "invalid" }`, or `{ status: "error", error_key, request_id? }` (`unauthenticated`, `sameEmail`, `emailTaken`, `rateLimited`, `notConfigured`, `server`).
