# Schema: `public.prompt_reviews`

**Status:** Created in `20261116000000_add_collaborative_review.sql` (local only).

One row per pull-request-style review cycle on a post.

## Columns

| Column             | Type          | Constraints / Default                                                                              | Notes                                                                      |
| ------------------ | ------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `id`               | `uuid`        | PK, `gen_random_uuid()`                                                                            |                                                                            |
| `post_id`          | `uuid`        | `not null`, FK `posted_prompts(id)` `on delete cascade`                                            | Unique `(post_id, number)`; partial unique `prompt_reviews_one_active_idx` |
| `number`           | `integer`     | `not null`, `>= 1`                                                                                 | Sequential per post (`1, 2, ...`)                                          |
| `status`           | `text`        | `not null default 'open'`, in `('open', 'changes_requested', 'approved', 'rejected', 'withdrawn')` |                                                                            |
| `base_revision_id` | `uuid`        | FK `prompt_revisions(id)` `on delete set null`                                                     | Live revision this review proposes to replace (`null` for review #1)       |
| `opened_by`        | `uuid`        | FK `profiles(user_id)` `on delete set null`                                                        |                                                                            |
| `created_at`       | `timestamptz` | `not null default now()`                                                                           |                                                                            |
| `closed_at`        | `timestamptz` | Nullable                                                                                           | Cleared if reopened via `changes_requested`                                |
| `closed_by`        | `uuid`        | FK `profiles(user_id)` `on delete set null`                                                        |                                                                            |
