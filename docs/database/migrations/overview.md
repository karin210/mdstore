# Database Migrations

Applied order of SQL files in [`supabase/migrations/`](../../../supabase/migrations/). Never modify an applied migration; add a new migration via `npx supabase migration new <name>`.

| # | Migration File | Summary | Status |
| --- | --- | --- | --- |
| 1 | `20261110000000_create_posted_prompts.sql` | Creates `posted_prompts`, check constraints, `posted_prompts_author_id_idx`, and initial RLS policies. | Applied (hosted & local) |
| 2 | `20261114000000_add_review_workflow.sql` | Adds `kind`, `status`, `review_note`, `reviewed_at`, `reviewed_by`, `posted_prompts_status_created_at_idx`, `admins`, `is_admin()`, `stamp_review()`, and review RLS policies. | Applied (hosted & local) |
| 3 | `20261116000000_add_collaborative_review.sql` | Adds `profiles`, `post_authors`, `prompt_reviews`, `prompt_revisions`, `review_comments`, `post_invites`, `live_revision_id`, `start_post_review()`, and collaborative RPCs (`push_revision`, `add_review_comment`, `decide_review`, `withdraw_review`, co-author/invite RPCs); drops direct update policy on `posted_prompts`. | Local only (pending prod push) |
| 4 | `20261117000000_add_version_to_posted_prompts.sql` | Adds integer `version` (`>= 1`) to `posted_prompts`. | Local only |
| 5 | `20261118000000_add_agent_kind.sql` | Widens `kind` checks on `posted_prompts` and `prompt_revisions` to include `'agent'`. | Local only |
| 6 | `20261119000000_allow_username_change.sql` | Adds `profiles.username_changed_at` and `change_username()` (30-day cooldown, syncs `author_handle`). | Local only |
| 7 | `20261120000000_add_line_comment_side.sql` | Adds `review_comments.line_side` (`'new' \| 'old'`) and updates `add_review_comment()`. | Local only |
| 8 | `20261121000000_add_prompt_ratings.sql` | Adds `posted_prompts.rating_count` / `rating_sum`, `prompt_ratings`, `refresh_post_rating_totals()` trigger, and `rate_prompt()`. | Local only |
| 9 | `20261122000000_add_popular_prompts.sql` | Adds `popular_prompts(p_limit)` security-invoker ranking function. | Local only |
| 10 | `20261123000000_add_tested_models.sql` | Adds `are_model_ids()`, `tested_models`, `recommended_models`, `copy_live_revision_models()` trigger, and updates `start_post_review` / `push_revision`. | Local only |
| 11 | `20261124000000_add_output_examples.sql` | Creates `output-examples` Storage bucket + policies, `are_output_examples()` (max 6), `output_examples` column, and updates `start_post_review`, `copy_live_revision_models`, `push_revision`. | Local only |
| 12 | `20261125000000_staff_tested_with.sql` | Allows empty `works_with` (`<= 8` instead of `1..8`) on `posted_prompts` and `prompt_revisions`. | Written (check local/prod sync) |
| 13 | `20261125010000_ux_ui_and_code_conventions_categories.sql` | Migrates categories to `'ux-ui'`, `'frontend'`, `'code-conventions'` on `posted_prompts` and `prompt_revisions`. | Written (check local/prod sync) |
| 14 | `20261126000000_add_line_suggestions.sql` | Adds suggestion columns & `review_comments_pending_suggestions_idx`, `split_file_lines()`, `locate_suggestion()`, `apply_suggestions()`, `reject_suggestion()`, and updates `add_review_comment()`. | Local only |
| 15 | `20261126010000_add_delete_post.sql` | Adds `delete_post(p_post_id)` returning Storage paths for cleanup. | Local only |
| 16 | `20261201000000_add_prompt_test_runs.sql` | Adds `prompt_test_runs`, `record_test_runs()`, and `set_test_runs_included()`. | Local only |
| 17 | `20261202000000_add_tested_version.sql` | Converts `posted_prompts.version` to text (`is_version()`, `version_parts()`), adds `prompt_revisions.version`, updates `copy_live_revision_models()` and `record_test_runs()` (`p_version`), tightens insert RLS (`version = '1'`). | Local only |
| 18 | `20261203000000_unlimit_output_examples.sql` | Removes the 6-item cap from `are_output_examples()`. | Local only |
| 19 | `20261203010000_add_listing_translations.sql` | Adds `translations jsonb` to `prompt_revisions` and `posted_prompts`, `save_listing_translations()`, updates `copy_live_revision_models()` and insert RLS (`translations = '{}'`). | Local only |
| 20 | `20261203020000_add_file_translations.sql` | Adds `file_translations jsonb` to `prompt_revisions` and `posted_prompts`, `save_file_translation()`, updates `copy_live_revision_models()` and insert RLS (`file_translations = '{}'`). | Local only |
