# Login Route (`/login`)

**Source:** [`src/app/[locale]/login/page.tsx`](../../src/app/[locale]/login/page.tsx)  
**URL:** `/login` (`en`) or `/es/login` (`es`)

## Route Rules

- Single-card page (no `RouteIndexLayout`) hosting `LoginPanel` inside `<Suspense fallback={<LoginPanelSkeleton />}>`.
- `LoginPanel` provides two tabs (`SignInForm` and `SignUpForm`).
- Metadata sets `robots: { index: false }`.

## Security Constraints

- Publicly accessible.
- Return path (`?next=`) is validated through `getSafeRedirectPath()` ([`src/lib/safeRedirect.ts`](../../src/lib/safeRedirect.ts)) in both the client and server actions (`signIn`, `signUp`), allowing only relative single-leading-slash paths and falling back to `/upload` to prevent open redirects.
- Sign-up answers `"checkEmail"` even for existing accounts (Supabase Auth hides account existence).

## Middlewares Related to the Route

- [`src/proxy.ts`](../../src/proxy.ts) runs `next-intl` locale handling and `refreshSupabaseSession()`.

## Route Parameters

| Parameter | Type           | Description                           |
| --------- | -------------- | ------------------------------------- |
| `locale`  | `"en" \| "es"` | Resolved from the `[locale]` segment. |

## Search Queries

| Query   | Values                            | Purpose                                                                                 |
| ------- | --------------------------------- | --------------------------------------------------------------------------------------- |
| `next`  | Relative path (default `/upload`) | Safe post-login redirect target.                                                        |
| `mode`  | `"signin" \| "signup"`            | Selects the initial active tab on `LoginPanel`.                                         |
| `error` | `"confirm"`                       | Displays an email-link confirmation failure alert when redirected from `/auth/confirm`. |
