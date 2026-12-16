# Schema: `public.prompt_revisions`

**Status:** Created in `20261116000000_add_collaborative_review.sql`; extended through `20261203020000_add_file_translations.sql` (local only).

Immutable full snapshot of a listing and its `.md` file pushed by an author into a review.

## Columns

| Column               | Type          | Constraints / Default                                                                          | Notes                                               |
| -------------------- | ------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `id`                 | `uuid`        | PK, `gen_random_uuid()`                                                                        |                                                     |
| `post_id`            | `uuid`        | `not null`, FK `posted_prompts(id)` `on delete cascade`                                        | Unique `(post_id, number)`                          |
| `review_id`          | `uuid`        | `not null`, FK `prompt_reviews(id)` `on delete cascade`                                        |                                                     |
| `number`             | `integer`     | `not null`, `>= 1`                                                                             | Sequential per post across all reviews              |
| `created_by`         | `uuid`        | FK `profiles(user_id)` `on delete set null`                                                    |                                                     |
| `created_at`         | `timestamptz` | `not null default now()`                                                                       |                                                     |
| `kind`               | `text`        | `not null`, in `('prompt', 'skill', 'agent')`                                                  | `20261118000000`                                    |
| `file_name`          | `text`        | `not null`, same regex/len as `posted_prompts`                                                 |                                                     |
| `title`              | `text`        | `not null`, len `3..80`                                                                        |                                                     |
| `tagline`            | `text`        | `not null`, len `10..140`                                                                      |                                                     |
| `summary`            | `text`        | `not null`, len `20..400`                                                                      |                                                     |
| `category`           | `text`        | `not null`, in `('ux-ui', 'frontend', 'code-conventions', 'software-architecture', 'backend')` | `20261216000000`                                    |
| `meant_for`          | `text[]`      | `not null`, `cardinality` `1..6`                                                               |                                                     |
| `highlights`         | `text[]`      | `not null`, `cardinality` `1..10`                                                              |                                                     |
| `usage_steps`        | `text[]`      | `not null`, `cardinality` `1..8`                                                               |                                                     |
| `works_with`         | `text[]`      | `not null`, `cardinality <= 8`                                                                 | `20261125000000`                                    |
| `tested_models`      | `text[]`      | `not null default '{}'`, `cardinality <= 20`, `are_model_ids()`                                | `20261123000000`                                    |
| `recommended_models` | `text[]`      | `not null default '{}'`, `recommended_models <@ tested_models`                                 | `20261123000000`                                    |
| `output_examples`    | `jsonb`       | `not null default '[]'`, `are_output_examples()`                                               | `20261124000000`, cap removed `20261203000000`      |
| `content`            | `text`        | `not null`, len `1..204800`                                                                    |                                                     |
| `preview_line_count` | `integer`     | `not null`, `5..40`                                                                            |                                                     |
| `version`            | `text`        | Nullable, `is_version(version)`                                                                | Set when staff publish test runs (`20261202000000`) |
| `translations`       | `jsonb`       | `not null default '{}'`, `jsonb_typeof = 'object'`                                             | Machine translations (`20261203010000`)             |
| `file_translations`  | `jsonb`       | `not null default '{}'`, `jsonb_typeof = 'object'`                                             | Manual file translations (`20261203020000`)         |
