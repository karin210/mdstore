# Server Action: `create_post_invite`

- **Purpose & Source:** Generates a single-use, 7-day co-author invite token for a post. Defined in [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts).
- **Called From:** [`AuthorsPanel`](../../src/components/review/AuthorsPanel/AuthorsPanel.tsx) on `/prompts/[slug]/review`.
- **Input Schema & Validation:** `create_post_invite(p_post_id)` RPC generates 24 random bytes (48 hex chars).
- **Auth & Authorization:** `create_post_invite` (`security definer`) requires `require_profile()` and `is_post_owner(p_post_id)` (`MD403`).
- **Side Effects:** Stores the SHA-256 `digest` of the token in `public.post_invites` (the plaintext token is returned once and never stored).
- **Result & Error Behavior:** Returns `{ status: "ok", token }` or `{ status: "error", error_key, request_id? }`.
