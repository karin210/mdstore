# Database Diagrams

## Entity Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "has profile"
    AUTH_USERS ||--o| ADMINS : "may be admin"
    AUTH_USERS ||--o{ POSTED_PROMPTS : "creates (author_id)"
    AUTH_USERS ||--o{ PROMPT_RATINGS : "rates"

    PROFILES ||--o{ POST_AUTHORS : "authors"
    POSTED_PROMPTS ||--o{ POST_AUTHORS : "has authors"
    POSTED_PROMPTS ||--o{ PROMPT_REVIEWS : "has reviews"
    POSTED_PROMPTS ||--o{ PROMPT_REVISIONS : "has revisions"
    POSTED_PROMPTS ||--o{ REVIEW_COMMENTS : "has comments"
    POSTED_PROMPTS ||--o{ POST_INVITES : "has invites"
    POSTED_PROMPTS ||--o{ PROMPT_RATINGS : "receives"
    POSTED_PROMPTS ||--o{ PROMPT_TEST_RUNS : "has runs"
    POSTED_PROMPTS }o--o| PROMPT_REVISIONS : "live_revision_id"

    PROMPT_REVIEWS }o--o| PROMPT_REVISIONS : "base_revision_id"
    PROMPT_REVIEWS ||--o{ PROMPT_REVISIONS : "contains"
    PROMPT_REVIEWS ||--o{ REVIEW_COMMENTS : "contains"

    PROMPT_REVISIONS ||--o{ PROMPT_TEST_RUNS : "measured on"
    PROMPT_REVISIONS ||--o{ REVIEW_COMMENTS : "line comment on"
    PROMPT_REVISIONS ||--o{ REVIEW_COMMENTS : "applied_revision_id"
```

## Review & Publication Flow

```mermaid
flowchart LR
    Upload["POST /upload (insert posted_prompts)"] --> Trigger["Trigger: start_post_review()"]
    Trigger --> Review1["prompt_reviews #1 (open) + prompt_revisions #1"]
    Review1 -->|"push_revision() / apply_suggestions()"| RevisionN["New prompt_revisions row"]
    Review1 -->|"POST /api/v1/staff/test-runs"| Runs["prompt_test_runs + revision.version"]
    RevisionN -->|"decide_review('approved')"| Live["posted_prompts.live_revision_id = latest"]
    Live --> Copy["Trigger: copy_live_revision_models()"]
    Copy --> Public["Public /prompts/[slug] + /api/v1/prompts"]
```
