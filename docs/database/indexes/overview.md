# Database Indexes

All indexes are created in `supabase/migrations/`.

| Index | Table | Columns / Expression | Partial / Unique | Migration | Queries Served & Rationale |
| --- | --- | --- | --- | --- | --- |
| `posted_prompts_author_id_idx` | `posted_prompts` | `(author_id)` | Standard | `20261110000000` | Author lookups: author branch of RLS select policy, user cascade deletes, `/my-prompts`, `/profile`. |
| `posted_prompts_status_created_at_idx` | `posted_prompts` | `(status, created_at)` | Standard | `20261114000000` | Public listing (`status = 'approved'`) and legacy review queue (`status = 'pending'`, oldest first). `status` (equality) precedes `created_at` (sort) so rows return pre-ordered. **Chosen without measurements.** |
| `profiles_username_key` | `profiles` | `(lower(username))` | Unique | `20261116000000` | Case-insensitive username uniqueness (`@Ana` vs `@ana`) and `add_post_coauthor` / `change_username` lookups. |
| `post_authors_one_owner_idx` | `post_authors` | `(post_id)` | Unique where `role = 'owner'` | `20261116000000` | Enforces at most one owner per post at the database level. |
| `post_authors_user_id_idx` | `post_authors` | `(user_id)` | Standard | `20261116000000` | Finding all posts a user owns or co-authors (`mySubmissions.ts`, `get_review_access`). |
| `prompt_reviews_one_active_idx` | `prompt_reviews` | `(post_id)` | Unique where `status in ('open', 'changes_requested')` | `20261116000000` | Enforces at most one review in progress per post. |
| `prompt_reviews_status_created_at_idx` | `prompt_reviews` | `(status, created_at)` | Standard | `20261116000000` | Admin review queue (`/reviews` via `get_review_queue()`): active reviews ordered by `created_at`. |
| `prompt_revisions_review_id_idx` | `prompt_revisions` | `(review_id)` | Standard | `20261116000000` | Loading revisions belonging to a review (`decide_review`, `reviewData.ts`). |
| `review_comments_review_id_created_at_idx` | `review_comments` | `(review_id, created_at)` | Standard | `20261116000000` | Chronological timeline loading on `/prompts/[slug]/review`. |
| `review_comments_pending_suggestions_idx` | `review_comments` | `(review_id)` | Partial where `suggestion_state = 'pending'` | `20261126000000` | Fast lookup of unanswered suggestions for the review page's `SuggestionBatch` panel. |
| `prompt_ratings_user_id_idx` | `prompt_ratings` | `(user_id)` | Standard | `20261121000000` | Looking up a user's own ratings (`myRating.ts`) and user-deletion cascades. |
| `prompt_test_runs_post_id_idx` | `prompt_test_runs` | `(post_id)` | Standard | `20261201000000` | PostgREST embeds from `posted_prompts` (`DETAIL_COLUMNS`) and `reviewData.ts` loading all runs of a post. |

*(Primary key and inline `unique(...)` constraints—such as `posted_prompts(slug)`, `prompt_reviews(post_id, number)`, `prompt_revisions(post_id, number)`, `post_invites(token_hash)`, `prompt_test_runs(revision_id, test_id)`—also create backing unique B-tree indexes automatically.)*

**Measurement note:** Index choices were made as low-cost defaults without `EXPLAIN` profiling on production data volumes; verify query plans with `EXPLAIN` once data grows.
