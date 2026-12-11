# Decisions, Queue & Deletion

**Sources:** [`src/components/review/ReviewQueue/ReviewQueue.tsx`](../../../../src/components/review/ReviewQueue/ReviewQueue.tsx), [`DecisionForm`](../../../../src/components/review/DecisionForm/DecisionForm.tsx), [`WithdrawButton`](../../../../src/components/review/WithdrawButton/WithdrawButton.tsx), [`DeletePostButton`](../../../../src/components/shared/DeletePostButton/DeletePostButton.tsx)

## Admin Review Queue (`/reviews`)

- `get_review_queue()` ([`src/server/reviews/reviewQueue.ts`](../../../../src/server/reviews/reviewQueue.ts)) lists active reviews: `open` first (oldest first), followed by `changes_requested` (waiting on authors). Indicates whether a post is a new submission or an update to an already-live listing.

## Admin Decisions (`decide_review`)

- **Approved:** Latest revision becomes `posted_prompts.live_revision_id` and is copied to `posted_prompts` (trigger `copy_live_revision_models` carries models, screenshots, file translations, and tested version), updates cache tags (`updateTag`), and triggers background Azure translation (`after()` -> `refresh_listing_translation`). If the latest revision has no counted test runs, `DecisionForm` warns and requires a second click (**"Approve without test data"**).
- **Changes requested:** Reopens for author revision; requires a message.
- **Rejected:** Closes the review; marks a never-approved post `rejected` (an already-approved post keeps its live version); requires a message.

## Withdraw & Permanent Delete

- **Withdraw (`WithdrawButton`):** Inline two-step confirm in review sidebar; calls `withdraw_review` (owner only).
- **Delete post (`DeletePostButton`):** Inline two-step confirm on `/profile` and `/my-prompts`; calls `delete_post` (owner only), cascading all DB rows and deleting the owner's screenshot files from Storage.
