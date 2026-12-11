# Server Actions Overview

All Next.js Server Actions (`"use server"`) live under `src/server/` and never throw raw errors to the client; instead they return typed discriminated result objects with localized error keys, logging unexpected exceptions via [`logServerError`](../../src/server/logServerError.ts) with a correlation `requestId` / `request_id`.

## Server Action Inventory

| Action                    | Source                                                                                   | Domain       | Doc                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------- |
| `signIn`                  | [`src/server/auth/actions.ts`](../../src/server/auth/actions.ts)                         | Auth         | [sign-in](sign-in.md)                                 |
| `signUp`                  | [`src/server/auth/actions.ts`](../../src/server/auth/actions.ts)                         | Auth         | [sign-up](sign-up.md)                                 |
| `set_username`            | [`src/server/profiles/actions.ts`](../../src/server/profiles/actions.ts)                 | Profiles     | [set-username](set-username.md)                       |
| `change_username`         | [`src/server/profiles/actions.ts`](../../src/server/profiles/actions.ts)                 | Profiles     | [change-username](change-username.md)                 |
| `change_email`            | [`src/server/profiles/actions.ts`](../../src/server/profiles/actions.ts)                 | Profiles     | [change-email](change-email.md)                       |
| `change_password`         | [`src/server/profiles/actions.ts`](../../src/server/profiles/actions.ts)                 | Profiles     | [change-password](change-password.md)                 |
| `search_usernames`        | [`src/server/profiles/searchUsernames.ts`](../../src/server/profiles/searchUsernames.ts) | Profiles     | [search-usernames](search-usernames.md)               |
| `postPrompt`              | [`src/server/prompts/actions.ts`](../../src/server/prompts/actions.ts)                   | Prompts      | [post-prompt](post-prompt.md)                         |
| `delete_post`             | [`src/server/prompts/deletePost.ts`](../../src/server/prompts/deletePost.ts)             | Prompts      | [delete-post](delete-post.md)                         |
| `rate_prompt`             | [`src/server/ratings/actions.ts`](../../src/server/ratings/actions.ts)                   | Ratings      | [rate-prompt](rate-prompt.md)                         |
| `push_revision`           | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [push-revision](push-revision.md)                     |
| `add_review_comment`      | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [add-review-comment](add-review-comment.md)           |
| `apply_suggestions`       | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [apply-suggestions](apply-suggestions.md)             |
| `reject_suggestion`       | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [reject-suggestion](reject-suggestion.md)             |
| `decide_review`           | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [decide-review](decide-review.md)                     |
| `set_test_runs_included`  | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [set-test-runs-included](set-test-runs-included.md)   |
| `withdraw_review`         | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [withdraw-review](withdraw-review.md)                 |
| `add_post_coauthor`       | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [add-post-coauthor](add-post-coauthor.md)             |
| `remove_post_author`      | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [remove-post-author](remove-post-author.md)           |
| `create_post_invite`      | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [create-post-invite](create-post-invite.md)           |
| `accept_post_invite`      | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [accept-post-invite](accept-post-invite.md)           |
| `save_file_translation`   | [`src/server/reviews/actions.ts`](../../src/server/reviews/actions.ts)                   | Reviews      | [save-file-translation](save-file-translation.md)     |
| `translate_listing_again` | [`src/server/translations/actions.ts`](../../src/server/translations/actions.ts)         | Translations | [translate-listing-again](translate-listing-again.md) |
