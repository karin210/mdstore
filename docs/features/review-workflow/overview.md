# Feature: Review Workflow

Status: built and tested on the local stack; every migration through `20261203020000` is on `mdstore-prod`, and `20261204000000_add_immediate_publishing.sql` (publishing without review) is applied with `npm run db:push`.

Authors choose, on the upload form, between **publishing at once** and **sending for review first**:

- **Send for review first** (`status = 'pending'`): the post goes through a pull-request-style review before becoming public. Nothing appears on `/prompts/[slug]` to the public until an admin approves it.
- **Publish now** (`status = 'published'`, `20261204000000_add_immediate_publishing.sql`): the post is public at once. Review #1 is born closed with the status `published` (never in the admin queue) and revision 1 is live straight away. Published posts can be rated and appear in the popular list, but they have **no reviewed badge**, and their listing leaves out "Tested with" and "Usage and performance" (and their outline links).

Either way, updates to a live post run in a new review without touching the live version until approved. That is also how a published post is **sent for review later**: an author pushes a version (unchanged, if they like) from the review page's "Push a new version" tab, which opens review #2 against the live revision; approving it turns the post `approved`. Approved posts carry the **Reviewed** badge on their listing and on home page cards (`is_reviewed` on `PromptView` and `PromptCardData`: `true` for approved, `false` for published).

## Lifecycle

```text
post from /upload ──► review #1 open, revision 1
                          │
      authors push ──────►│◄────── comments, line comments, suggestions (authors + admins)
                          │
   admin decides ─────────┼── changes_requested ──► authors push again (review reopens)
                          ├── approved ──► latest revision copied to public post (live)
                          ├── rejected ──► closed (pending post becomes rejected; approved keeps live)
   owner withdraws ───────┴── withdrawn ──► closed

publish now ──► review #1 closed as `published`, revision 1 live, no reviewed badge

approved or published post + author pushes ──► review #2 opens (base_revision_id = live_revision_id)
                                               approved ──► post becomes `approved` (reviewed badge)
```

- At most one review in progress (`open` or `changes_requested`) per post.
- Revision numbers run sequentially per post across all its reviews.
- Closed reviews are read-only for everyone.
- Self-review is allowed because the site currently has a single admin.
- Dates on review pages render in UTC so server and browser agree.

## Error Code Mapping (`ERROR_KEYS_BY_CODE`)

| SQLSTATE         | `review.errors.*` Key | Meaning                                                       |
| ---------------- | --------------------- | ------------------------------------------------------------- |
| `MD401`, `42501` | `unauthenticated`     | Not signed in.                                                |
| `MD403`          | `forbidden`           | Not allowed (not author, owner, or admin).                    |
| `MD404`          | `notFound`            | Post, review, revision, suggestion, or user not found.        |
| `MD409`          | `closed`              | Review closed or invalid state for action.                    |
| `MD422`          | `invalid`             | Invalid input, line out of range, or overlapping suggestions. |
| `MD428`          | `usernameRequired`    | Caller has no `@username` yet.                                |

## Sub-Features

- [Revisions & Diffs](revisions-and-diffs/overview.md)
- [Comments & Line Suggestions](comments-and-suggestions/overview.md)
- [Co-Authors & Invite Links](coauthors-and-invites/overview.md)
- [Decisions, Queue & Deletion](decisions-and-queue/overview.md)

## Not Built Yet

- Notifications (email or in-app): authors check the review page to see feedback.
- Editing/deleting comments, threaded replies to line comments, resolving plain comments, withdrawing a suggestion.
- Pagination (review page currently loads all revisions of a post).
- Native review of Spanish copy.
- Playwright E2E tests for the review pages.
