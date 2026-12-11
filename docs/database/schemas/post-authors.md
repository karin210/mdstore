# Schema: `public.post_authors`

**Status:** Created in `20261116000000_add_collaborative_review.sql` (local only).

Maps posts to their owner and co-authors (`role` per post).

## Columns

| Column      | Type          | Constraints / Default                                                   | Notes                                                                        |
| ----------- | ------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `post_id`   | `uuid`        | PK (composite), `not null`, FK `posted_prompts(id)` `on delete cascade` |                                                                              |
| `user_id`   | `uuid`        | PK (composite), `not null`, FK `profiles(user_id)` `on delete cascade`  | Requires a `profiles` row                                                    |
| `role`      | `text`        | `not null`, in `('owner', 'coauthor')`                                  | Partial unique index `post_authors_one_owner_idx` ensures one owner per post |
| `joined_at` | `timestamptz` | `not null default now()`                                                | Determines co-author order in bylines                                        |
