# Server Action: `accept_post_invite`

- **Purpose & Source:** Accepts a co-author invite token after explicit confirmation, adding the signed-in user as a co-author. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`InviteAccept`](../../src/components/review/InviteAccept/InviteAccept.tsx) on `/invite/[token]`.
- **Input Schema & Validation:** Client/action checks `INVITE_TOKEN_PATTERN` (`^[0-9a-f]{48}$`); `accept_post_invite(p_token)` RPC hashes the token (`sha256`), locks the `post_invites` row, checks existence (`MD404`), and verifies not used/expired (`MD409`).
- **Auth & Authorization:** `accept_post_invite` (`security definer`) requires `require_profile()` (signed-in user with `@username`, else `MD401`/`MD428`). If the caller is already an author, returns the post's slug without consuming the invite.
- **Side Effects:** Inserts `(post_id, v_user, 'coauthor')` into `post_authors`, marks `post_invites` as used (`used_by`, `used_at`), and calls `refresh_public_post(result.value)` (`updateTag`).
- **Result & Error Behavior:** Returns `{ status: "ok", slug }` or `{ status: "error", error_key, request_id? }`.
