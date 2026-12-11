# E2E & Manual Testing

## Current Status

- No automated Playwright E2E test suite exists yet (async Server Components and full browser flows like sign-up -> upload -> review -> download cannot be tested with Vitest alone).

## Manual Verification Procedures

- **Auth, Upload & Collaborative Review (Local Stack):**
  1. Start local Supabase (`npx supabase start`) and dev server (`npm run dev`).
  2. Sign up owner, co-author, and admin accounts; promote admin in local Studio SQL Editor (`insert into public.admins ...`).
  3. Post from `/upload`, verify `pending` status and 404 to signed-out visitors, open `/prompts/[slug]/review`, add co-author / test invite link, push revision 2, add line comments & suggestions, approve from `/reviews` or Conversation tab, and verify public `/prompts/[slug]` and byline.
- **Test Runs & Version Flow:**
  1. Upload a prompt matching a `PROMPT_V<x>.md` snapshot, publish with `publish-prompt-test.ps1`, uncheck a broken run on the Tests tab, approve, and verify Usage & Performance + Tested With + Version on `/prompts/[slug]`.
- **CLI Smoke Test:**
  1. `npm run build; npm run start` and `npm run cli:build`.
  2. Run `search`, `add` (confirming prompt refusal vs skill/agent install), `list`, `outdated`, and `update` against `MDSTORE_API_URL=http://localhost:3000`.
