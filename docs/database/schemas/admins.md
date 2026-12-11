# Schema: `public.admins`

**Status:** Created in `20261114000000_add_review_workflow.sql` (applied to hosted & local).

Lists user accounts with site-wide admin privileges (reviewing submissions, publishing test runs, managing translations).

## Columns

| Column    | Type   | Constraints / Default                       | Notes |
| --------- | ------ | ------------------------------------------- | ----- |
| `user_id` | `uuid` | PK, FK `auth.users(id)` `on delete cascade` |       |

## Access Rules

- RLS enabled with **no policies** (inaccessible via PostgREST).
- Read only by `public.is_admin()` (`security definer`) and managed directly via the Supabase SQL Editor.
