# Schema: `public.prompt_ratings`

**Status:** Created in `20261121000000_add_prompt_ratings.sql` (local only).

Stores individual 1–5 star ratings from signed-in readers on approved posts.

## Columns

| Column       | Type          | Constraints / Default                                                   | Notes |
| ------------ | ------------- | ----------------------------------------------------------------------- | ----- |
| `post_id`    | `uuid`        | PK (composite), `not null`, FK `posted_prompts(id)` `on delete cascade` |       |
| `user_id`    | `uuid`        | PK (composite), `not null`, FK `auth.users(id)` `on delete cascade`     |       |
| `stars`      | `smallint`    | `not null`, `between 1 and 5`                                           |       |
| `created_at` | `timestamptz` | `not null default now()`                                                |       |
| `updated_at` | `timestamptz` | `not null default now()`                                                |       |

## Behavior

- Private per user (RLS `select` allows only `user_id = (select auth.uid())`).
- Trigger `prompt_ratings_refresh_totals` (`refresh_post_rating_totals()`) keeps `posted_prompts.rating_count` and `posted_prompts.rating_sum` synchronized.
- Written only via `rate_prompt(p_slug, p_stars)` (`p_stars is null` deletes the rating).
