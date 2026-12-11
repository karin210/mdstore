# Schema: `public.prompt_test_runs`

**Status:** Created in `20261201000000_add_prompt_test_runs.sql` (local only).

Stores staff-measured agent/model evaluation runs attached to a specific `prompt_revisions` row.

## Columns

| Column               | Type          | Constraints / Default                                     | Notes                                        |
| -------------------- | ------------- | --------------------------------------------------------- | -------------------------------------------- |
| `id`                 | `uuid`        | PK, `gen_random_uuid()`                                   |                                              |
| `post_id`            | `uuid`        | `not null`, FK `posted_prompts(id)` `on delete cascade`   |                                              |
| `revision_id`        | `uuid`        | `not null`, FK `prompt_revisions(id)` `on delete cascade` | Unique `(revision_id, test_id)`              |
| `test_id`            | `text`        | `not null`, len `1..120`                                  | Matches `mdstore-tests` folder name          |
| `scenario`           | `text`        | `not null`, len `1..120`                                  |                                              |
| `framework`          | `text`        | `not null`, len `1..40`                                   |                                              |
| `agent`              | `text`        | `not null`, len `1..40`                                   |                                              |
| `agent_version`      | `text`        | len `1..40`                                               | Nullable                                     |
| `model_id`           | `text`        | `not null`, len `1..80`                                   | Exact model ID                               |
| `model_name`         | `text`        | len `1..80`                                               | Nullable display name                        |
| `effort`             | `text`        | len `1..20`                                               | Nullable (`null` when `n/a`)                 |
| `run_date`           | `date`        | `not null`                                                |                                              |
| `net_context_growth` | `integer`     | `not null`, `>= 0`                                        | Tokens                                       |
| `total_tokens`       | `bigint`      | `not null`, `>= 0`                                        | Tokens                                       |
| `duration_minutes`   | `integer`     | `not null`, `>= 0`                                        | Minutes                                      |
| `included`           | `boolean`     | `not null default true`                                   | Admins toggle via `set_test_runs_included()` |
| `created_by`         | `uuid`        | `not null`, FK `auth.users(id)`                           |                                              |
| `created_at`         | `timestamptz` | `not null default now()`                                  |                                              |
| `updated_at`         | `timestamptz` | `not null default now()`                                  |                                              |
