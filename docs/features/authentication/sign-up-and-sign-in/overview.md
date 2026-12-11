# Sign-Up, Sign-In & Sessions

## Sign-Up Rules (`credentials.ts` & `username.ts`)

| Field    | Rule                                                                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email    | `name@domain.tld`, max 254 chars, trimmed and lowercased.                                                                                                                                   |
| Password | 8–72 chars (bcrypt cap), no spaces, at least one lowercase, one uppercase, and one digit; any symbol allowed (never required). `generateSuggestedPassword()` generates compliant passwords. |
| Username | 2–39 chars `[A-Za-z0-9._-]`; optional leading `@` stripped; case-insensitive unique on `public.profiles`.                                                                                   |

- Sign-up sends `username` in user metadata; database trigger `on_auth_user_created` (`create_profile_for_new_user`) inserts the `profiles` row without failing sign-up if a race occurs (the app prompts `PickUsernameForm` later if missing).
- Existing emails answer `"checkEmail"` to prevent account enumeration.

## Sign-In & Safe Redirects

- `signIn` only requires a non-empty password (allowing legacy accounts predating sign-up rules).
- Redirect targets (`?next=`) pass through `getSafeRedirectPath()` ([`src/lib/safeRedirect.ts`](../../../../src/lib/safeRedirect.ts)), accepting only relative paths starting with a single `/` (defaulting to `/upload`).

## Email Links (`/auth/confirm`)

- Accepts `?token_hash=...&type=...` (`verifyOtp`) and `?code=...` (`exchangeCodeForSession`).
- Allowed `type` values: `signup`, `invite`, `magiclink`, `recovery`, `email_change`, `email`.
- On failure, redirects to `/login?error=confirm`.
- Supabase dashboard **Site URL** and **Redirect URLs** must allow `<origin>/auth/confirm**` and `<origin>/es/auth/confirm**`.

## Sessions & Sign-Out

- [`src/proxy.ts`](../../../../src/proxy.ts) calls `refreshSupabaseSession()` on every non-API request (`getClaims()`, renewing cookies on both request and response with anti-cache headers).
- Server code reads the verified user via `getSignedInUser()` (`getClaims()`, never raw cookies).
- `AccountControl` signs out in the browser and listens to `onAuthStateChange` to refresh server-rendered views on `SIGNED_IN` / `SIGNED_OUT`.
