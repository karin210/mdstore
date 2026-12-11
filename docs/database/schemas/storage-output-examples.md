# Storage Bucket: `output-examples`

**Status:** Created in `20261124000000_add_output_examples.sql` (local only).

Public Supabase Storage bucket storing output preview screenshots uploaded by prompt authors.

## Bucket Configuration

| Setting              | Value                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `id` / `name`        | `output-examples`                                                                          |
| `public`             | `true` (listing pages render images via public URLs)                                       |
| `file_size_limit`    | `2097152` (2 MiB, matching `MAX_OUTPUT_IMAGE_BYTES` in `src/lib/validation/promptPost.ts`) |
| `allowed_mime_types` | `['image/png', 'image/jpeg', 'image/webp']` (matching `OUTPUT_IMAGE_TYPES`)                |

## Path Convention & Policies

- Path format enforced by `are_output_examples()`: `<user_uuid>/<file_uuid>.(png|jpg|webp)`.
- **Insert / Select / Delete on `storage.objects`:** Permitted for `authenticated` users only when `bucket_id = 'output-examples'` and `(storage.foldername(name))[1] = (select auth.uid())::text`.
- **Cleanup note:** When `delete_post()` deletes a post, `src/server/prompts/deletePost.ts` removes only paths starting with `${user_id}/`; screenshots uploaded by co-authors in other folders remain in Storage.
