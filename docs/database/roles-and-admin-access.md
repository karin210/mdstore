# Roles & Admin Access

## PostgreSQL / Supabase API Roles

- `anon`: Unauthenticated visitors using `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Can read approved `posted_prompts`, `profiles`, `post_authors` (for visible posts), live `prompt_test_runs`, and call `popular_prompts()`. Cannot execute write RPCs.
- `authenticated`: Signed-in users with a valid JWT. Subject to RLS and per-RPC ownership/admin checks (`is_post_author`, `is_post_owner`, `is_admin`).

## Admin Privileges (`public.admins`)

- `public.admins (user_id)` is the sole source of truth for admin status.
- RLS is enabled on `public.admins` with **no policies**, so the PostgREST API can never read or mutate it.
- Only `public.is_admin()` (`security definer`, `set search_path = ''`) reads `public.admins`.
- **Note:** Admins may review their own posts (currently a single-admin setup).

## Granting or Revoking Admin Access

Run in the Supabase SQL Editor (hosted dashboard or local Studio `http://127.0.0.1:54323`):

```sql
-- Grant admin
insert into public.admins (user_id)
select id from auth.users where email = '<user-email>';

-- Revoke admin
delete from public.admins
where user_id = (select id from auth.users where email = '<user-email>');
```
