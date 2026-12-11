# Testing Overview

## Test Runners & Commands

| Layer             | Runner                     | Command(s)                                                        | Locations                            |
| ----------------- | -------------------------- | ----------------------------------------------------------------- | ------------------------------------ |
| Unit tests (Site) | Vitest 5 (`node` env)      | `npm test`, `npx vitest run --project site`, `npm run test:watch` | `src/**/*.test.ts`                   |
| Unit tests (CLI)  | Vitest 5 (`node` env)      | `npm test`, `npm run cli:test`                                    | `packages/cli/src/**/*.test.ts`      |
| Database tests    | pgTAP (`supabase test db`) | `npm run db:test` (requires Docker + `npx supabase start`)        | `supabase/tests/database/*.test.sql` |

_(No Playwright E2E suite exists yet; async Server Components are verified manually over HTTP/browser.)_

## Test Inventory

### Site Unit Tests (`src/**/*.test.ts`)

| File                                                                                                         | What It Tests                                                                               |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| [`src/data/aiModels.test.ts`](../../src/data/aiModels.test.ts)                                               | `to_tested_models` ordering/flags and `is_model_id` registry lookup                         |
| [`src/lib/estimateContextTokens.test.ts`](../../src/lib/estimateContextTokens.test.ts)                       | `estimate_context_tokens` rounding/floor and catalogue token sync                           |
| [`src/lib/postPreview.test.ts`](../../src/lib/postPreview.test.ts)                                           | `build_preview_listing` field mapping, blank handling, and staff-only test data             |
| [`src/lib/PostPreviewReceiver.test.ts`](../../src/lib/PostPreviewReceiver.test.ts)                           | `PostPreviewReceiver` multi-tab form switching, blob URL lifecycle, and file reading        |
| [`src/lib/rating.test.ts`](../../src/lib/rating.test.ts)                                                     | `to_prompt_rating`, `rating_fill_percent`, and `stars_schema` (`1..5` or `null`)            |
| [`src/lib/safeRedirect.test.ts`](../../src/lib/safeRedirect.test.ts)                                         | `getSafeRedirectPath` rejecting open redirects (`//`, `/\`, full URLs)                      |
| [`src/lib/slugify.test.ts`](../../src/lib/slugify.test.ts)                                                   | `slugify` accent stripping, kebab-case, and length cap without trailing dash                |
| [`src/lib/review/diffLines.test.ts`](../../src/lib/review/diffLines.test.ts)                                 | `diff_lines` Myers diff and `group_into_hunks` context/pinned unchanged lines               |
| [`src/lib/review/reviewView.test.ts`](../../src/lib/review/reviewView.test.ts)                               | `get_review_revisions`, `get_base_revision`, `build_timeline`, `diff_listing_fields`        |
| [`src/lib/review/suggestions.test.ts`](../../src/lib/review/suggestions.test.ts)                             | `locate_suggestion`, `get_suggestion_view`, `ranges_overlap`, `lines_from_text`             |
| [`src/lib/testRuns/testRuns.test.ts`](../../src/lib/testRuns/testRuns.test.ts)                               | `summarize_test_runs` filtering `included` runs, averages, and setup grouping               |
| [`src/lib/translations/fileTranslations.test.ts`](../../src/lib/translations/fileTranslations.test.ts)       | `read_file_translations` and `pick_file_translation`                                        |
| [`src/lib/translations/listingTranslations.test.ts`](../../src/lib/translations/listingTranslations.test.ts) | `read_listing_translations`, `pick_listing_translation`, `fits_listing`, segment round-trip |
| [`src/lib/translations/translatorMarkup.test.ts`](../../src/lib/translations/translatorMarkup.test.ts)       | `to_translator_html` (`notranslate` spans) and `from_translator_html`                       |
| [`src/lib/validation/accountChanges.test.ts`](../../src/lib/validation/accountChanges.test.ts)               | `get_next_username_change` 30-day cooldown, password change rules, server schemas           |
| [`src/lib/validation/credentials.test.ts`](../../src/lib/validation/credentials.test.ts)                     | Email/password helper chunks, Chrome/Safari suggestions, `signUpSchema`                     |
| [`src/lib/validation/promptPost.test.ts`](../../src/lib/validation/promptPost.test.ts)                       | `checkKind`, `promptPostSchema`, `check_output_examples`, `check_coauthors`                 |
| [`src/lib/validation/username.test.ts`](../../src/lib/validation/username.test.ts)                           | `get_username_guidance` and `username_schema` (`@` stripping)                               |

### CLI Unit Tests (`packages/cli/src/*.test.ts`)

| File                                                                           | What It Tests                                                                                        |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| [`packages/cli/src/config.test.ts`](../../packages/cli/src/config.test.ts)     | `get_base_url` env override and parity with `siteConfig.url`                                         |
| [`packages/cli/src/hash.test.ts`](../../packages/cli/src/hash.test.ts)         | `sha256_hex`, `verify_sha256`, and `hash_file`                                                       |
| [`packages/cli/src/install.test.ts`](../../packages/cli/src/install.test.ts)   | `install_prompt` writes, overwrite confirmation, SHA-256 refusal, `--path` containment, paid refusal |
| [`packages/cli/src/kinds.test.ts`](../../packages/cli/src/kinds.test.ts)       | Keeps CLI `kinds` synced with `prompt_kinds` in `src/data/prompts.ts`                                |
| [`packages/cli/src/lockfile.test.ts`](../../packages/cli/src/lockfile.test.ts) | `mdstore.lock.json` round-trip, legacy numeric version coercion, corrupt lockfile errors             |
| [`packages/cli/src/paths.test.ts`](../../packages/cli/src/paths.test.ts)       | `resolve_inside_root`, `to_posix_relative`, symlink containment (`assert_real_path_inside`)          |
| [`packages/cli/src/targets.test.ts`](../../packages/cli/src/targets.test.ts)   | `plan_install`, `plan_custom_path`, `detect_tool` precedence                                         |
| [`packages/cli/src/version.test.ts`](../../packages/cli/src/version.test.ts)   | `is_version`, `read_version`, `compare_versions` part-by-part ordering                               |

### Database pgTAP Tests (`supabase/tests/database/*.test.sql`)

| File                            | Plan | What It Tests                                                                                               |
| ------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| `delete_post.test.sql`          | 9    | Owner delete cascade, Storage path return, non-owner/admin `MD403`/`MD404`                                  |
| `file_translations.test.sql`    | 10   | Insert denial for authors, admin save/remove, live revision propagation                                     |
| `line_comment_side.test.sql`    | 9    | `new` vs `old` diff side line comments and bounds                                                           |
| `line_suggestions.test.sql`     | 27   | Adding suggestions, `apply_suggestions`, edits, overlaps, outdated checks, `reject_suggestion`              |
| `listing_translations.test.sql` | 9    | Author insert refusal, admin `save_listing_translations`, live propagation                                  |
| `output_examples.test.sql`      | 8    | Unlimited screenshot list shape validation through posting, revision, approval                              |
| `popular_prompts.test.sql`      | 5    | Ranking by exact average stars then `created_at`, excluding unpublished posts                               |
| `prompt_ratings.test.sql`       | 14   | Rating 1–5/null, author self-rating `MD403`, private RLS, trigger totals                                    |
| `review_workflow.test.sql`      | 40   | Visibility, `push_revision`, `add_review_comment`, `decide_review`, `withdraw_review`, co-authors & invites |
| `test_runs.test.sql`            | 13   | Publishing by SHA-256 or revision number, `set_test_runs_included`, live vs private RLS                     |
| `tested_models.test.sql`        | 9    | Model ID arrays, subset constraints, revision/approval propagation                                          |
| `tested_version.test.sql`       | 14   | Version labeling via `record_test_runs`, approval propagation, downgrade refusal (`MD422`)                  |
| `username_change.test.sql`      | 10   | `change_username()`, 30-day cooldown (`MD429`), uniqueness, `author_handle` sync                            |

## Focused Test Docs

- [Unit Tests (Vitest)](unit-tests.md)
- [Database Tests (pgTAP)](database-tests.md)
- [Prompt Testing Procedure (`mdstore-tests`)](prompt-testing-procedure.md)
- [E2E & Manual Testing](e2e-and-manual.md)
