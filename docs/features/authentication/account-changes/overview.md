# Account Changes (`/profile`)

Implemented in [`src/server/profiles/actions.ts`](../../../../src/server/profiles/actions.ts) and [`src/components/profile/`](../../../../src/components/profile/AccountDetails/AccountDetails.tsx). All actions re-verify the session on the server and return typed errors mapped via `auth.json`.

| Change | Mechanism | Constraints |
| --- | --- | --- |
| **Initial username** | `set_username` action | For accounts predating usernames (`PickUsernameForm`); inserts into `profiles` under RLS. |
| **Rename username** | `change_username()` RPC | **30-day cooldown** (`USERNAME_CHANGE_COOLDOWN_DAYS`, `profiles.username_changed_at`); rewrites `posted_prompts.author_handle` on owned posts; calls `updateTag(POSTED_PROMPTS_TAG)` to refresh public bylines. |
| **Email change** | `change_email` -> `supabase.auth.updateUser` | Sends confirmation link(s) to `/auth/confirm?next=/profile` (both old and new addresses when `double_confirm_changes` is enabled). Rejects changing to current email (`sameEmail`). |
| **Password change** | `change_password` | Re-authenticates with `current_password` via `signInWithPassword` first, then calls `updateUser({ password })` enforcing sign-up complexity and `passwordUnchanged` check. |
