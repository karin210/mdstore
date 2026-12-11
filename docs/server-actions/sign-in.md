# Server Action: `signIn`

- **Purpose & Source:** Authenticates a user with email and password and redirects to a validated return path. Defined in [`src/server/auth/actions.ts`](../../src/server/auth/actions.ts).
- **Called From:** [`SignInForm`](../../src/components/login/SignInForm/SignInForm.tsx) (via [`LoginPanel`](../../src/components/login/LoginPanel/LoginPanel.tsx)) on `/login`.
- **Input Schema & Validation:** `signInSchema` in [`src/lib/validation/credentials.ts`](../../src/lib/validation/credentials.ts) (normalizes/validates email; checks non-empty password). Return path `submission.next` is validated via `getSafeRedirectPath()`.
- **Auth & Authorization:** Public (unauthenticated callers).
- **Side Effects:** Calls `supabase.auth.signInWithPassword()`, which sets session cookies; redirects via `next-intl` `redirect({ href, locale })`.
- **Result & Error Behavior:** Redirects on success (throws Next.js redirect). Returns `{ status: "invalid", fieldErrors }` on schema failure, or `{ status: "error", errorKey, requestId? }` mapping Supabase errors (`invalidCredentials`, `emailNotConfirmed`, `rateLimited`, `notConfigured`, `server`).
