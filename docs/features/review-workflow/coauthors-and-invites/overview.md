# Co-Authors & Invite Links

**Sources:** [`src/components/review/AuthorsPanel/AuthorsPanel.tsx`](../../../../src/components/review/AuthorsPanel/AuthorsPanel.tsx), [`InviteBody`](../../../../src/components/review/InviteBody/InviteBody.tsx), [`InviteAccept`](../../../../src/components/review/InviteAccept/InviteAccept.tsx), [`src/server/reviews/invites.ts`](../../../../src/server/reviews/invites.ts)

## Roles & Byline

- One **owner** (the submitter) and any number of **co-authors**.
- Public byline (`getByline` in `postedPrompts.ts`): `@owner` first, then co-authors in `joined_at` order.
- Co-authors can push revisions, comment, suggest, accept/reject suggestions, and leave the post (`remove_post_author`). Only the owner can add/remove co-authors, create invites, withdraw reviews, or delete the post.

## Adding Co-Authors

1. **On `/upload`:** `CoauthorPicker` searches usernames via `search_usernames` (up to 10); `postPrompt` calls `add_post_coauthor` right after creating the post and reports any usernames that failed.
2. **From `/prompts/[slug]/review` sidebar (`AuthorsPanel`):** Owner adds directly by `@username` (`add_post_coauthor`) or removes with a two-step inline confirmation (`remove_post_author`).
3. **One-time invite link (`create_post_invite` -> `/invite/[token]`):** Generates a 48-char hex token (valid 7 days, single use; only its SHA-256 hash is stored in `post_invites`). Opening `/invite/[token]` via GET never auto-joins; the visitor signs in, ensures they have a `@username`, and clicks **"Join as co-author"** (`accept_post_invite`).
