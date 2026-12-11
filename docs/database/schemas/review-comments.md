# Schema: `public.review_comments`

**Status:** Created in `20261116000000_add_collaborative_review.sql`; extended in `20261120000000_add_line_comment_side.sql` and `20261126000000_add_line_suggestions.sql` (local only).

Holds all timeline entries for a review: general comments, line comments (`new` or `old` side), line suggestions, and review decisions.

## Columns

| Column                | Type          | Constraints / Default                                           | Notes                                                                                     |
| --------------------- | ------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `id`                  | `uuid`        | PK, `gen_random_uuid()`                                         |                                                                                           |
| `review_id`           | `uuid`        | `not null`, FK `prompt_reviews(id)` `on delete cascade`         |                                                                                           |
| `post_id`             | `uuid`        | `not null`, FK `posted_prompts(id)` `on delete cascade`         | Denormalized so RLS avoids joins                                                          |
| `author_id`           | `uuid`        | FK `profiles(user_id)` `on delete set null`                     |                                                                                           |
| `body`                | `text`        | len `<= 5000`                                                   | Required unless `decision` or `suggestion` is set (`review_comments_body_required_check`) |
| `revision_id`         | `uuid`        | FK `prompt_revisions(id)` `on delete cascade`                   | Set with `line_number` for line comments/suggestions                                      |
| `line_number`         | `integer`     | `>= 1`                                                          | Requires `revision_id is not null`                                                        |
| `line_side`           | `text`        | `not null default 'new'`, in `('new', 'old')`                   | `20261120000000`                                                                          |
| `decision`            | `text`        | in `('approved', 'changes_requested', 'rejected', 'withdrawn')` |                                                                                           |
| `suggestion`          | `text[]`      | No null elements, joined len `<= 204800`                        | Replacement lines (`'{}'` deletes) (`20261126000000`)                                     |
| `line_end`            | `integer`     | `>= line_number`, requires `suggestion is not null`             | End line of multi-line suggestion                                                         |
| `suggestion_state`    | `text`        | in `('pending', 'accepted', 'rejected')`                        | Null iff `suggestion is null`                                                             |
| `applied_suggestion`  | `text[]`      | Nullable                                                        | Populated when author edits replacement before accepting                                  |
| `applied_revision_id` | `uuid`        | FK `prompt_revisions(id)` `on delete set null`                  | Revision created by `apply_suggestions()`                                                 |
| `resolved_by`         | `uuid`        | FK `profiles(user_id)` `on delete set null`                     | Author who accepted/rejected                                                              |
| `resolved_at`         | `timestamptz` | Nullable                                                        |                                                                                           |
| `created_at`          | `timestamptz` | `not null default now()`                                        |                                                                                           |
