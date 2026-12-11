# Local Supabase Setup

Status: **done** locally. Running the local stack keeps development isolated from `mdstore-prod`.

## How the Pieces Fit

- **Docker Desktop (WSL 2):** Runs local Supabase containers (Postgres, GoTrue Auth, PostgREST API, Storage, Studio, Inbucket).
- **`npx supabase start`:** Starts containers and applies `supabase/migrations/` on first start.
- **`.env.local`:** Points Next.js at `http://127.0.0.1:54321` instead of the hosted project.

## Setup Steps

1. **Install & start Docker Desktop** (`docker --version` must succeed).
2. **Start Supabase:** `npx supabase start`. Note the printed API URL and publishable key (or run `npx supabase status`).
3. **Create `.env.local`** from `.env.example`:
   ```text
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key-from-supabase-status>
   ```
4. **Create a local user:** Start `npm run dev`, sign up at `http://localhost:3000/login`. (`enable_confirmations = false` in `supabase/config.toml`, so sign-up creates an active session immediately; if enabled, emails arrive at `http://127.0.0.1:54324`).
5. **Make the user a local admin:** In local Studio (`http://127.0.0.1:54323`), run:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = '<your-email>';
   ```

## Useful Commands

- `npx supabase migration up`: Apply new migrations locally without wiping data.
- `npx supabase db reset`: Rebuild local database from scratch (wipes local data, accounts, and admin rows).
- `npm run db:test`: Run pgTAP tests in `supabase/tests/database/` against the local stack.
- `npx supabase stop`: Stop containers.
- `npm run db:push`: Pushes to the linked remote project (`package.json` script passes `--remote` — be cautious not to push unintended changes to `mdstore-prod`).
