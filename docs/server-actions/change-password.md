# Server Action: `change_password`

- **Purpose & Source:** Updates the signed-in user's password after verifying their current password. Defined in [`src/server/profiles/actions.ts`](../../src/server/profiles/actions.ts).
- **Called From:** [`ChangePasswordForm`](../../src/components/profile/ChangePasswordForm/ChangePasswordForm.tsx) on `/profile`.
- **Input Schema & Validation:** `change_password_schema` in [`src/lib/validation/accountChanges.ts`](../../src/lib/validation/accountChanges.ts) (non-empty `current_password`, `new_password` matching sign-up complexity rules and differing from `current_password`).
- **Auth & Authorization:** Calls `getSignedInUser()` (must have `user.email`), then verifies `current_password` via `supabase.auth.signInWithPassword()` before calling `supabase.auth.updateUser({ password })`.
- **Side Effects:** Renews session cookies via `signInWithPassword()` and updates the user's password in Supabase Auth.
- **Result & Error Behavior:** Returns `{ status: "saved" }`, `{ status: "invalid", field, guidance_key }` (`currentPasswordWrong`, `passwordUnchanged`, `passwordRules`), or `{ status: "error", error_key, request_id? }` (`unauthenticated`, `rateLimited`, `notConfigured`, `server`).
