# Schema: `public.posted_prompts`

**Status:** Created in `20261110000000_create_posted_prompts.sql` (applied to hosted & local); extended through `20261203020000_add_file_translations.sql` (local only after `20261114000000`).

One row per user-submitted prompt, skill, or agent. Holds the latest revision while `status = 'pending'`, and the live revision once `status = 'approved'` (reviewed) or `status = 'published'` (published at once, without review; `20261204000000_add_immediate_publishing.sql`).

## Columns

| Column               | Type          | Constraints / Default                                                                            | Notes                                                                         |
| -------------------- | ------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `id`                 | `uuid`        | PK, `gen_random_uuid()`                                                                          |                                                                               |
| `slug`               | `text`        | `not null unique`, `^[a-z0-9]+(-[a-z0-9]+)*$`, len `<= 80`                                       | URL identifier                                                                |
| `author_id`          | `uuid`        | `not null default auth.uid()`, FK `auth.users(id)` `on delete cascade`                           | Original submitter                                                            |
| `author_handle`      | `text`        | `not null`, `^@[A-Za-z0-9._-]{2,39}$`                                                            | Legacy / fallback byline; updated by `change_username()`                      |
| `file_name`          | `text`        | `not null`, `^[a-z0-9]+(-[a-z0-9]+)*\.md$`, len `<= 64`                                          | Download filename                                                             |
| `title`              | `text`        | `not null`, len `3..80`                                                                          |                                                                               |
| `tagline`            | `text`        | `not null`, len `10..140`                                                                        |                                                                               |
| `summary`            | `text`        | `not null`, len `20..400`                                                                        |                                                                               |
| `category`           | `text`        | `not null`, in `('ux-ui', 'frontend', 'code-conventions')`                                       | Matches `promptCategories` (`20261125010000`)                                 |
| `kind`               | `text`        | `not null default 'prompt'`, in `('prompt', 'skill', 'agent')`                                   | Matches `prompt_kinds` (`20261118000000`)                                     |
| `version`            | `text`        | `not null default '1'`, `is_version(version)`                                                    | Tested version (`20261202000000`)                                             |
| `meant_for`          | `text[]`      | `not null`, `cardinality` `1..6`                                                                 | Technologies supported                                                        |
| `highlights`         | `text[]`      | `not null`, `cardinality` `1..10`                                                                |                                                                               |
| `usage_steps`        | `text[]`      | `not null`, `cardinality` `1..8`                                                                 |                                                                               |
| `works_with`         | `text[]`      | `not null`, `cardinality <= 8`                                                                   | Empty allowed since `20261125000000`                                          |
| `tested_models`      | `text[]`      | `not null default '{}'`, `cardinality <= 20`, `are_model_ids()`                                  | Legacy/optional (`20261123000000`)                                            |
| `recommended_models` | `text[]`      | `not null default '{}'`, `recommended_models <@ tested_models`                                   | Legacy/optional (`20261123000000`)                                            |
| `output_examples`    | `jsonb`       | `not null default '[]'`, `are_output_examples()`                                                 | Array of `{ path, caption }` (`20261124000000`, cap removed `20261203000000`) |
| `content`            | `text`        | `not null`, len `1..204800`                                                                      | Full `.md` text (max 200 KB)                                                  |
| `preview_line_count` | `integer`     | `not null`, `5..40`                                                                              | Default `12` from app                                                         |
| `status`             | `text`        | `not null default 'pending'`, in `('pending', 'approved', 'published', 'rejected', 'withdrawn')` | `20261116000000`, `20261204000000`                                            |
| `review_note`        | `text`        | len `<= 1000`                                                                                    | Rejection note                                                                |
| `reviewed_at`        | `timestamptz` |                                                                                                  | Filled by `stamp_review()` trigger                                            |
| `reviewed_by`        | `uuid`        | FK `auth.users(id)` `on delete set null`                                                         | Filled by `stamp_review()` trigger                                            |
| `live_revision_id`   | `uuid`        | FK `prompt_revisions(id)` `on delete set null`                                                   | Null until first approval (`20261116000000`)                                  |
| `rating_count`       | `integer`     | `not null default 0`, `>= 0`                                                                     | Maintained by `refresh_post_rating_totals()` (`20261121000000`)               |
| `rating_sum`         | `integer`     | `not null default 0`, `>= 0`                                                                     | Maintained by `refresh_post_rating_totals()` (`20261121000000`)               |
| `translations`       | `jsonb`       | `not null default '{}'`, `jsonb_typeof = 'object'`                                               | Machine translations (`20261203010000`)                                       |
| `file_translations`  | `jsonb`       | `not null default '{}'`, `jsonb_typeof = 'object'`                                               | Manual file translations (`20261203020000`)                                   |
| `created_at`         | `timestamptz` | `not null default now()`                                                                         |                                                                               |

**Rule duplication:** Length, regex, category, and array-size rules mirror [`src/lib/validation/promptPost.ts`](../../../src/lib/validation/promptPost.ts). Update both together when changing constraints.
