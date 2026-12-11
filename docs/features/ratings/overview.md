# Feature: Ratings

**Sources:** [`src/lib/rating.ts`](../../../src/lib/rating.ts), [`src/server/ratings/actions.ts`](../../../src/server/ratings/actions.ts), [`src/server/ratings/myRating.ts`](../../../src/server/ratings/myRating.ts), [`src/components/prompt-detail/RatingSummary/RatingSummary.tsx`](../../../src/components/prompt-detail/RatingSummary/RatingSummary.tsx), [`PromptRatings`](../../../src/components/prompt-detail/PromptRatings/PromptRatings.tsx), [`RatingForm`](../../../src/components/prompt-detail/RatingForm/RatingForm.tsx), [`RatingStars`](../../../src/components/shared/RatingStars/RatingStars.tsx)

## How It Works

- Any signed-in user (including admins) can rate an **approved** posted prompt from 1 to 5 stars, update their rating, or remove it (`stars = null`).
- **Ownership rule:** A post's owner and co-authors cannot rate their own prompt (`rate_prompt` raises `MD403`).
- **Privacy & Denormalized Totals:** Individual rows in `public.prompt_ratings` are readable only by their own `user_id` under RLS. Trigger `prompt_ratings_refresh_totals` (`refresh_post_rating_totals`) maintains `posted_prompts.rating_count` and `rating_sum` transactionally so cached listing pages, homepage rankings (`popular_prompts`), and `GET /api/v1/prompts` read aggregates without extra joins.
- `RatingSummary` renders stars, 1-decimal average, and count under the listing tagline; `PromptRatings` loads `get_my_rating(slug)` inside `<Suspense>` so the page shell remains cacheable.
- `rate_prompt` calls `updateTag(getPostedPromptTag(slug))` and `updateTag(POSTED_PROMPTS_TAG)` after saving.
