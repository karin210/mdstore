# Supabase CLI & CI Configuration

## Local Supabase Stack ([`supabase/config.toml`](../../supabase/config.toml))

- `project_id = "mdstore"`
- **Postgres:** major version `17`, port `54322` (shadow port `54320`).
- **API:** port `54321`, schemas `["public", "graphql_public"]`, `extra_search_path = ["public", "extensions"]`, `max_rows = 1000`.
- **Studio & Inbucket (local SMTP):** Studio on `54323`, local email testing web UI on `54324`.
- **Auth (`[auth]` and `[auth.email]`):**
  - `site_url = "http://localhost:3000"`
  - `additional_redirect_urls = ["http://localhost:3000/auth/confirm**", "http://localhost:3000/es/auth/confirm**"]`
  - `enable_confirmations = false` (local sign-ups get an immediate session; turn on to test confirmation emails at `:54324`).
  - `double_confirm_changes = true`
  - `minimum_password_length = 6` (`password_requirements = ""`, so the app's stricter `credentials.ts` rules apply).
- **Migrations & Seed:** `supabase/migrations/` enabled; `seed.sql` configured if present.

## GitHub Actions CI ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml))

- **Triggers:** Push to `main` or `dev`, and all pull requests (`concurrency` cancels in-progress runs per ref).
- **Environment:** `ubuntu-latest`, Node 24 installed from `mise.toml` via `jdx/mise-action@v5`, npm cache keyed on `package-lock.json`.
- **Steps:** `npm ci` -> `npm run lint` -> `npm run format:check` -> `npm test -- --project site` -> `npm run build` -> `npm run cli:test` -> `npm run cli:build` -> `node packages/cli/dist/cli.js --version`.
- `npm run db:test` (pgTAP) is not in CI yet because it requires Docker + `supabase start`.
