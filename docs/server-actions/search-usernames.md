# Server Action: `search_usernames`

- **Purpose & Source:** Searches existing `@username` values (excluding the caller) for picking co-authors on the upload form. Defined in [`src/server/profiles/searchUsernames.ts`](../../src/server/profiles/searchUsernames.ts).
- **Called From:** [`CoauthorPicker`](../../src/components/upload/CoauthorPicker/CoauthorPicker.tsx) on `/upload`.
- **Input Schema & Validation:** Normalizes query with `normalize_username()` and checks `USERNAME_SEARCH_PATTERN` ([`src/lib/validation/username.ts`](../../src/lib/validation/username.ts)); returns empty array immediately if the query cannot match a username fragment.
- **Auth & Authorization:** Calls `get_signed_in_profile()` and rejects signed-out callers with `unauthenticated`. Queries `profiles` (publicly selectable under RLS), escaping `_` wildcards in `ILIKE` and limiting to 8 results.
- **Side Effects:** Read-only.
- **Result & Error Behavior:** Returns `{ status: "ok", usernames }` or `{ status: "error", error_key, request_id? }` (`unauthenticated`, `notConfigured`, `server`).
