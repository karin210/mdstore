# Server Action: `set_username`

- **Purpose & Source:** Sets the initial `@username` for a signed-in user who does not yet have a `profiles` row. Defined in [`src/server/profiles/actions.ts`](../../src/server/profiles/actions.ts).
- **Called From:** [`PickUsernameForm`](../../src/components/shared/PickUsernameForm/PickUsernameForm.tsx) (shown on `/upload`, `/profile`, `/prompts/[slug]/review`, and `/invite/[token]` when a signed-in user lacks a username).
- **Input Schema & Validation:** `username_schema` in [`src/lib/validation/username.ts`](../../src/lib/validation/username.ts) (2–39 chars `[A-Za-z0-9._-]`, optional leading `@` stripped).
- **Auth & Authorization:** Calls `getSignedInUser()` (`getClaims()`). Inserts into `public.profiles` where RLS requires `(select auth.uid()) = user_id`.
- **Side Effects:** Inserts one row into `public.profiles`.
- **Result & Error Behavior:** Returns `{ status: "saved" }`, `{ status: "invalid", guidance_key }` (`usernameTaken` or schema key), or `{ status: "error", error_key, request_id? }` (`unauthenticated`, `alreadySet`, `notConfigured`, `server`).
