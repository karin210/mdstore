# Server Action: `rate_prompt`

- **Purpose & Source:** Saves or removes the signed-in reader's 1–5 star rating on an approved posted prompt. Defined in [`src/server/ratings/actions.ts`](../../src/server/ratings/actions.ts).
- **Called From:** [`RatingForm`](../../src/components/prompt-detail/RatingForm/RatingForm.tsx) on `/prompts/[slug]`.
- **Input Schema & Validation:** `stars_schema` in [`src/lib/rating.ts`](../../src/lib/rating.ts) (integer `1..5` or `null`) and `SLUG_PATTERN` in [`src/server/prompts/postedPromptsTable.ts`](../../src/server/prompts/postedPromptsTable.ts).
- **Auth & Authorization:** Calls `rate_prompt(p_slug, p_stars)` RPC (`security definer`), which requires a signed-in user (`MD401`/`42501`), an `approved` post (`MD404`), and verifies `!is_post_author(v_post_id)` so authors cannot rate their own prompt (`MD403`).
- **Side Effects:** Inserts/updates/deletes in `public.prompt_ratings`, triggering `refresh_post_rating_totals()` to update `posted_prompts.rating_count` and `rating_sum`; calls `updateTag(getPostedPromptTag(slug))` and `updateTag(POSTED_PROMPTS_TAG)`.
- **Result & Error Behavior:** Returns `{ status: "saved", stars }` or `{ status: "error", error_key, request_id? }` (`unauthenticated`, `forbidden`, `notFound`, `invalid`, `notConfigured`, `server`).
