# Revisions & Diffs

**Sources:** [`src/lib/review/diffLines.ts`](../../../../src/lib/review/diffLines.ts), [`src/lib/review/reviewView.ts`](../../../../src/lib/review/reviewView.ts), [`src/components/review/RevisionChanges/RevisionChanges.tsx`](../../../../src/components/review/RevisionChanges/RevisionChanges.tsx), [`src/components/review/DiffTable/DiffTable.tsx`](../../../../src/components/review/DiffTable/DiffTable.tsx), [`src/components/review/RevisionFile/RevisionFile.tsx`](../../../../src/components/review/RevisionFile/RevisionFile.tsx)

## Pushing Revisions

- Authors (owner or co-author) push from the `revise` tab using `PostPromptForm` (prefilled with the latest revision; `.md` file optional, carrying over the latest file if omitted; optional note up to 5000 chars in DB / 1000 chars in UI copy).
- What the prompt was tested with (`works_with`, `tested_models`, `recommended_models`) and `preview_line_count` carry over automatically; staff test runs belong to each revision's SHA-256.

## File & Changes Tabs

- **File tab (`RevisionFile`):** Shows the selected revision's `.md` file with clickable line numbers and inline `LineThread` comments. Admins also see `FileTranslationForm` here.
- **Changes tab (`RevisionChanges` + `DiffTable`):**
  - `diff_listing_fields()` summarizes before/after changes to listing metadata.
  - `get_base_revision()` compares revision 1 of a later review against `base_revision_id` (the live version), and subsequent revisions against the previous revision of the same review (revision 1 of a new post has no base).
  - `diff_lines()` runs a dependency-free Myers line diff (beyond 4000 edits, skips optimal alignment in the middle and marks removed then added while preserving matching head/tail).
  - `group_into_hunks()` shows 3 unchanged context lines around edits, collapses unchanged spans, and keeps pinned unchanged lines that have comments visible.
