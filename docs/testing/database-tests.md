# Database Tests (pgTAP)

**Location:** `supabase/tests/database/*.test.sql`  
**Command:** `npm run db:test` (`supabase test db`)

## Environment Requirements

- Requires Docker Desktop and a running local Supabase stack (`npx supabase start`).
- Not run in GitHub Actions CI yet.
- Each `.test.sql` file wraps its assertions in `begin; ... rollback;` (transaction rolled back at the end so runs are repeatable and leave no state behind).

## Covered Cases

- **Authorization & RLS:** Tests switch `role` / `request.jwt.claim.sub` between anonymous (`anon`), signed-in non-authors, co-authors, post owners, and admins (`public.admins`) to verify `MD401`, `MD403`, `MD404`, `MD409`, `MD422`, `MD428`, `MD429`, and RLS select visibility.
- **Business Rules:** Review lifecycle (`open` -> `changes_requested` -> `approved`/`rejected`/`withdrawn`), line suggestion relocation (`locate_suggestion`) & multi-suggestion application, 30-day username cooldown, star rating trigger totals, popular prompt ordering, version downgrade prevention, SHA-256 test run matching, and translation write guards.
- **Gap:** `posted_prompts` insert policy edge cases have no standalone pgTAP file yet (covered indirectly by `review_workflow`, `tested_version`, `listing_translations`, and `file_translations`).
