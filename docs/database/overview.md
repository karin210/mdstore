# Database Overview

**Technology:** PostgreSQL 17 via Supabase (`@supabase/supabase-js`, `@supabase/ssr`). There is no ORM; the schema, constraints, RLS policies, functions, and triggers are plain SQL in [`supabase/migrations/`](../../supabase/migrations/).

**Status:**

- `20261110000000` and `20261114000000` are applied to the hosted project (`mdstore-prod`) and the local stack.
- `20261116000000` through `20261203020000` are built and tested on the local stack (`20261125000000` and `20261125010000` were noted as unapplied in prior docs; apply all pending migrations to `mdstore-prod` via `npm run db:push -- --remote` together with the matching app release).

## Source of Truth

- **Every schema change is a SQL file** in `supabase/migrations/` named `<timestamp>_<what>.sql` (`npx supabase migration new <name>`). Never edit an applied migration and never modify tables directly in the Supabase dashboard.
- Two independent databases are built from these files: the **hosted** project (`mdstore-prod`, updated via `npm run db:push`) and the **local** Docker stack (`npx supabase start` / `npx supabase db reset`). They share migrations, never data.
- **Database tests:** pgTAP suite in `supabase/tests/database/*.test.sql`, run against the local stack via `npm run db:test`.

## Main Data Relationships

- `public.profiles` stores one `@username` per `auth.users` account.
- `public.posted_prompts` stores one row per user-submitted listing; `status` starts as `'pending'` and moves to `'approved'`, `'rejected'`, or `'withdrawn'`.
- `public.post_authors` links `posted_prompts` to `profiles` (`owner` or `coauthor`).
- `public.prompt_reviews` models pull-request-style reviews per post (`1, 2, ...`, at most one active `open` or `changes_requested` per post).
- `public.prompt_revisions` stores every immutable snapshot pushed into a review (`1, 2, ...` per post). Approving a review sets `posted_prompts.live_revision_id` and copies the live revision's listing fields, models, examples, translations, and tested version onto `posted_prompts`.
- `public.review_comments` holds timeline notes, line comments (`new` or `old` diff side), line suggestions (`suggestion_state`), and review decisions.
- `public.prompt_test_runs` stores staff-measured agent/model runs per revision (`unique (revision_id, test_id)`).
- `public.prompt_ratings` stores one 1–5 star rating per `(post_id, user_id)`; a trigger maintains `rating_count` and `rating_sum` on `posted_prompts`.
- `public.post_invites` stores SHA-256 hashes of 7-day single-use co-author invite tokens.
- `public.admins` lists `user_id` values granted admin privileges via `is_admin()`.

## Directory Structure

- **Schemas:** [`schemas/`](schemas/posted-prompts.md) (one file per table and storage bucket)
- **Indexes:** [`indexes/overview.md`](indexes/overview.md)
- **Migrations:** [`migrations/overview.md`](migrations/overview.md)
- **Diagrams:** [`diagrams/erd.md`](diagrams/erd.md)
- **Policies, Functions & Roles:** [RLS Policies](rls-policies.md), [Functions & Triggers](functions-and-triggers.md), [Roles & Admin Access](roles-and-admin-access.md), [Local Setup](local-setup.md)

## Pending Work

- Wire `npm run db:types` output (`src/lib/supabase/database.types.ts`) into the Supabase clients so queries on `posted_prompts` and review tables are type-checked.
- Push pending migrations (`20261116000000`–`20261203020000`) to `mdstore-prod` via `npm run db:push -- --remote`.
- Add dedicated pgTAP tests for `posted_prompts` insert/visibility constraints beyond the review/feature test suites.
- Decide long-term query strategy (RPCs via `supabase.rpc()` vs direct SQL driver).
