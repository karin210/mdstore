# Schema: `public.profiles`

**Status:** Created in `20261116000000_add_collaborative_review.sql`; extended in `20261119000000_allow_username_change.sql` (local only).

Stores one public `@username` per account for bylines, review comments, and co-author lookups.

## Columns

| Column                | Type          | Constraints / Default                       | Notes                                                                     |
| --------------------- | ------------- | ------------------------------------------- | ------------------------------------------------------------------------- |
| `user_id`             | `uuid`        | PK, FK `auth.users(id)` `on delete cascade` |                                                                           |
| `username`            | `text`        | `not null`, `^[A-Za-z0-9._-]{2,39}$`        | Case-insensitive unique via `profiles_username_key`                       |
| `created_at`          | `timestamptz` | `not null default now()`                    |                                                                           |
| `username_changed_at` | `timestamptz` | Nullable                                    | Enforces 30-day rename cooldown in `change_username()` (`20261119000000`) |

**Rule duplication:** Username pattern mirrors [`src/lib/validation/username.ts`](../../../src/lib/validation/username.ts).
