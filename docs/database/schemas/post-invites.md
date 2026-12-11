# Schema: `public.post_invites`

**Status:** Created in `20261116000000_add_collaborative_review.sql` (local only).

Stores SHA-256 hashes of single-use, 7-day co-author invite tokens.

## Columns

| Column       | Type          | Constraints / Default                                   | Notes                                |
| ------------ | ------------- | ------------------------------------------------------- | ------------------------------------ |
| `id`         | `uuid`        | PK, `gen_random_uuid()`                                 |                                      |
| `post_id`    | `uuid`        | `not null`, FK `posted_prompts(id)` `on delete cascade` |                                      |
| `token_hash` | `bytea`       | `not null unique`                                       | `extensions.digest(token, 'sha256')` |
| `created_by` | `uuid`        | `not null`, FK `profiles(user_id)` `on delete cascade`  | Post owner                           |
| `created_at` | `timestamptz` | `not null default now()`                                |                                      |
| `expires_at` | `timestamptz` | `not null default now() + interval '7 days'`            |                                      |
| `used_by`    | `uuid`        | FK `profiles(user_id)` `on delete set null`             |                                      |
| `used_at`    | `timestamptz` | Nullable                                                |                                      |

## Access Rules

- RLS enabled with **no policies**; accessed strictly via `create_post_invite()`, `get_post_invite()`, and `accept_post_invite()`.
