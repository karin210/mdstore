# Server Action: `change_username`

- **Purpose & Source:** Renames the signed-in user's `@username`, enforcing a 30-day cooldown and updating `posted_prompts.author_handle` on posts they own. Defined in [`src/server/profiles/actions.ts`](../../src/server/profiles/actions.ts).
- **Called From:** [`ChangeUsernameForm`](../../src/components/profile/ChangeUsernameForm/ChangeUsernameForm.tsx) on `/profile`.
- **Input Schema & Validation:** `username_schema` in [`src/lib/validation/username.ts`](../../src/lib/validation/username.ts).
- **Auth & Authorization:** Calls `change_username(p_username)` RPC (`security definer`), which calls `require_profile()`, validates regex, checks `profiles.username_changed_at` (30-day cooldown), and checks case-insensitive uniqueness.
- **Side Effects:** Updates `profiles` and `posted_prompts.author_handle`; calls `updateTag(POSTED_PROMPTS_TAG)` to refresh cached public bylines.
- **Result & Error Behavior:** Returns `{ status: "saved", username }`, `{ status: "invalid", guidance_key }`, or `{ status: "error", error_key }` mapping `MD409`/`23505` (`usernameTaken`), `MD422` (`usernameFormat`), `MD429` (`tooSoon`), `MD428` (`usernameRequired`), `MD401`/`42501` (`unauthenticated`).
