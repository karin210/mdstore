# Comments & Line Suggestions

**Sources:** [`src/lib/review/suggestions.ts`](../../../../src/lib/review/suggestions.ts), [`src/components/review/CommentForm/CommentForm.tsx`](../../../../src/components/review/CommentForm/CommentForm.tsx), [`LineThread`](../../../../src/components/review/LineThread/LineThread.tsx), [`SuggestionCard`](../../../../src/components/review/SuggestionCard/SuggestionCard.tsx), [`SuggestionBatch`](../../../../src/components/review/SuggestionBatch/SuggestionBatch.tsx)

## Thread & Line Comments

- Authors and admins can post general timeline comments or line comments while a review is `open` or `changes_requested`.
- **Sides (`line_side`):** `"new"` comments on the revision's own file (shown on both File and Changes tabs); `"old"` comments on removed lines of the base file (shown on the Changes tab and tinted red in the Conversation timeline with a deep link to Changes).

## Line Suggestions

- Reviewers (admins and co-authors) can check **Suggest a change** on the File tab or on added/unchanged lines (`line_side = "new"`) of the Changes tab, select an end line (up to 50 lines), and provide replacement lines (empty text deletes the lines; comment is optional).
- **Answering (authors only; staff do not push versions):**
  - **Accept** (`apply_suggestions`): applies replacement to the review's latest revision and pushes one new revision.
  - **Edit and accept** (`apply_suggestions` with custom `lines`): lets the author modify the replacement before pushing (`applied_suggestion` records the edited lines).
  - **Reject** (`reject_suggestion`): marks `rejected` with an optional reply on the line thread.
  - **SuggestionBatch:** At the top of the Conversation tab, authors can apply multiple non-overlapping acceptable suggestions into **one** combined revision.
- **Outdated detection:** Both `locate_suggestion` in PostgreSQL and `locate_suggestion` in `suggestions.ts` check if the original lines still match at the same line numbers or appear uniquely elsewhere in the latest revision; otherwise the suggestion is marked **outdated** and can only be rejected. Overlapping or file-emptying batches are rejected.
