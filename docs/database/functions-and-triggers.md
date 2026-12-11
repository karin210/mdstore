# Database Functions & Triggers

All custom functions set `search_path = ''` to prevent schema-shadowing attacks. Write RPCs and internal helpers use `security definer` and raise custom SQLSTATE codes (`MD401`, `MD403`, `MD404`, `MD409`, `MD422`, `MD428`, `MD429`).

## Triggers & Trigger Functions

| Trigger | Table & Timing | Function | Security | Purpose |
| --- | --- | --- | --- | --- |
| `posted_prompts_stamp_review` | `posted_prompts` BEFORE UPDATE | `stamp_review()` | Invoker | Sets `reviewed_at = now()` and `reviewed_by = auth.uid()` when `status` changes. |
| `on_auth_user_created` | `auth.users` AFTER INSERT | `create_profile_for_new_user()` | `security definer` (revoked from `public`, `anon`, `authenticated`) | Inserts `profiles` row from `raw_user_meta_data->>'username'`; ignores collisions/invalid formats so sign-up succeeds. |
| `posted_prompts_start_review` | `posted_prompts` AFTER INSERT | `start_post_review()` | `security definer` (revoked from `public`, `anon`, `authenticated`) | Adds poster as `'owner'` in `post_authors`, opens `prompt_reviews` #1, and copies post into `prompt_revisions` #1. |
| `posted_prompts_copy_live_models` | `posted_prompts` BEFORE UPDATE OF `live_revision_id` | `copy_live_revision_models()` | `security definer` (revoked from `public`, `anon`, `authenticated`) | Copies `tested_models`, `recommended_models`, `output_examples`, `translations`, `file_translations`, and `version` (guarding against version downgrade with `MD422`) onto `posted_prompts`. |
| `prompt_ratings_refresh_totals` | `prompt_ratings` AFTER INSERT/UPDATE/DELETE | `refresh_post_rating_totals()` | `security definer` (revoked from `public`, `anon`, `authenticated`) | Recomputes `posted_prompts.rating_count` and `rating_sum` transactionally. |

## Callable RPC Functions

| Function | Allowed Callers | Security | Summary |
| --- | --- | --- | --- |
| `is_admin()` | `public` / `authenticated` (used in RLS & RPCs) | `security definer`, `stable` | Checks existence of `(select auth.uid())` in `public.admins`. |
| `is_post_author(p_post_id)` | `public` / `authenticated` (used in RLS) | `security definer`, `stable` | Checks membership in `public.post_authors` without RLS recursion. |
| `is_post_owner(p_post_id)` | `public` / `authenticated` | `security definer`, `stable` | Checks `role = 'owner'` in `public.post_authors`. |
| `popular_prompts(p_limit)` | `anon`, `authenticated` | Invoker, `stable` | Returns up to 50 approved posts sorted by `rating_sum / rating_count` desc (nulls last), then `created_at` desc. |
| `change_username(p_username)` | `authenticated` | `security definer` | Validates username, enforces 30-day cooldown (`MD429`), updates `profiles` and owned `posted_prompts.author_handle`. |
| `push_revision(...)` | `authenticated` | `security definer` | Post authors push a new revision into active review (or open a new review on an approved post). |
| `add_review_comment(...)` | `authenticated` | `security definer` | Post authors or admins add thread comment, line comment (`new`/`old`), or line suggestion (`pending`). |
| `apply_suggestions(p_review_id, p_suggestions, p_note)` | `authenticated` | `security definer` | Post authors apply non-overlapping suggestions (bottom-up) and call `push_revision()` once. |
| `reject_suggestion(p_comment_id, p_reply)` | `authenticated` | `security definer` | Post authors reject a pending suggestion with optional line reply. |
| `decide_review(p_review_id, p_decision, p_body)` | `authenticated` | `security definer` | Admins approve (setting `live_revision_id`), request changes, or reject a review. |
| `withdraw_review(p_review_id)` | `authenticated` | `security definer` | Post owner withdraws an active review. |
| `add_post_coauthor(p_post_id, p_username)` | `authenticated` | `security definer` | Post owner adds co-author by username (`'added' \| 'already_author' \| 'not_found'`). |
| `remove_post_author(p_post_id, p_user_id)` | `authenticated` | `security definer` | Owner removes co-author or co-author leaves. |
| `create_post_invite(p_post_id)` | `authenticated` | `security definer` | Owner generates 7-day single-use invite token (stores SHA-256 hash). |
| `get_post_invite(p_token)` | `authenticated` | `security definer`, `stable` | Returns `{ slug, title, invite_state }` (`'valid' \| 'used' \| 'expired'`) for signed-in users. |
| `accept_post_invite(p_token)` | `authenticated` | `security definer` | Signed-in user with profile joins as `coauthor` and marks invite used. |
| `rate_prompt(p_slug, p_stars)` | `authenticated` | `security definer` | Non-author rates an approved post (1–5) or removes rating (`null`). |
| `delete_post(p_post_id)` | `authenticated` | `security definer` | Owner deletes post and returns all `output_examples` paths for Storage cleanup. |
| `record_test_runs(p_slug, p_content_sha256, p_revision_number, p_runs, p_version)` | `authenticated` | `security definer` | Admins upsert test runs (matched by SHA-256 or revision number) and set revision/post tested `version`. |
| `set_test_runs_included(p_revision_id, p_included_ids)` | `authenticated` | `security definer` | Admins toggle `included` flags on a revision's test runs. |
| `save_listing_translations(p_revision_id, p_translations)` | `authenticated` | `security definer` | Admins store Azure machine translations (up to 64 KB) on revision and live post. |
| `save_file_translation(p_revision_id, p_locale, p_content)` | `authenticated` | `security definer` | Admins save/remove manual `.md` translations on revision and live post. |

## Internal Immutable / Helper Functions

- `require_profile()` (`security definer`, revoked from `public`, `anon`, `authenticated`): enforces `auth.uid()` (`MD401`) and `profiles` row (`MD428`).
- `count_file_lines(text)`, `are_model_ids(text[])`, `are_output_examples(jsonb)`, `is_version(text)`, `version_parts(text)`.
- `split_file_lines(text)` and `locate_suggestion(text[], integer, text[])` (revoked from `public`, `anon`, `authenticated`).
