# Server Action: `signUp`

- **Purpose & Source:** Creates a new Supabase Auth account with a `@username` stored in user metadata and either signs the user in immediately or requests email confirmation. Defined in [`src/server/auth/actions.ts`](../../src/server/auth/actions.ts).
- **Called From:** [`SignUpForm`](../../src/components/login/SignUpForm/SignUpForm.tsx) (via [`LoginPanel`](../../src/components/login/LoginPanel/LoginPanel.tsx)) on `/login`.
- **Input Schema & Validation:** `signUpSchema` in [`src/lib/validation/credentials.ts`](../../src/lib/validation/credentials.ts) (email, username, 8–72 char password rules). Also checks `is_username_taken(supabase, username)` before calling Supabase Auth.
- **Auth & Authorization:** Public (unauthenticated callers). Database trigger `on_auth_user_created` (`create_profile_for_new_user`) inserts the `profiles` row safely.
- **Side Effects:** Calls `supabase.auth.signUp()` with `emailRedirectTo` pointing to `/[locale]/auth/confirm?next=<safePath>` and `data: { username }`. Redirects immediately if a session starts (email confirmations off), otherwise triggers confirmation email.
- **Result & Error Behavior:** Returns `{ status: "checkEmail", email }` when confirmation is required (or when the email already exists, hiding account existence), `{ status: "invalid", fieldErrors }` on validation/taken username, or `{ status: "error", errorKey, requestId? }`.
