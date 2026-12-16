# Feature: Multi-File Listings

Status: built and tested on the local stack (`20261211000000_add_extra_files.sql` is pending push to `mdstore-prod`).

A listing can be a folder of Markdown files, not only one `.md`: a skill with its supporting files (`SKILL.md` plus `references/forms.md`…), or a prompt or an agent that comes with notes it reads. Every kind can have them.

## The model

- **Main file:** stays in `file_name` and `content` on `posted_prompts` and `prompt_revisions`, so single-file listings work exactly as before. It is the file a prompt is copied from, a skill's `SKILL.md` (always named `SKILL.md` inside the folder, whatever `file_name` says), or an agent's definition.
- **Extra files:** `extra_files jsonb` on both tables, `[{ "path": "references/forms.md", "content": "…" }]`, sorted by path; `'[]'` for a single file.
- **Rules** (`are_extra_files()` in the migration, mirrored by `check_extra_files` in [`src/lib/listingFiles.ts`](../../../src/lib/listingFiles.ts)): Markdown only, at most 20 extra files, up to four folders deep, every path part starting with a letter or a digit (no `..`, no hidden files, no absolute paths), paths unique ignoring case and never the main file's own name, up to 204800 characters each and 1048576 in all (main file included).
- **Identity:** `listing_sha256(content, extra_files)` is the main file's SHA-256 when there are no extra files (so `publish-prompt-test` and existing runs keep matching), else the SHA-256 of the manifest `"<main hash>\n"` + `"<file hash> <path>\n"` per extra file in path order. `record_test_runs` matches a hash with it.

## Flow

| Step      | Where                                                                                     | What happens                                                                                                                                                                                                                                                                                          |
| --------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pick      | Upload form (`PostPromptForm`, [`pickedFiles.ts`](../../../src/lib/forms/pickedFiles.ts)) | One or more `.md` files, or a folder (`webkitdirectory`). Non-Markdown, hidden and `node_modules` files are left out and listed. The author chooses the main file among those at the top (default: `SKILL.md`, else the only or first top file).                                                      |
| Validate  | `check_picked_files` (client), `read_submitted_extra_files` (server)                      | Same rules as the database; the server re-reads every file as UTF-8.                                                                                                                                                                                                                                  |
| Store     | `postPrompt`, `push_revision`                                                             | The insert carries `extra_files`; a revision with new files replaces the whole set, one without files keeps the latest revision's files. `start_post_review`, `push_revision` and the live-revision trigger carry the files along.                                                                    |
| Review    | `ReviewBody`, `RevisionFile`, `RevisionChanges`                                           | The File tab shows one file at a time (`?file=<path>`); the Changes tab diffs every changed file and marks added and removed ones. Line comments and suggestions carry `review_comments.file_path` (null for the main file); `apply_suggestions` applies each file's changes and pushes one revision. |
| Translate | `FileTranslationForm`                                                                     | Admins translate each extra file by hand: `extra_file_translations` (`{ "<locale>": { "<path>": "<file>" } }`), `save_file_translation(…, p_path)`.                                                                                                                                                   |
| Read      | Listing page, API, download, CLI                                                          | The listing lists the extra files (`<details>` each); the download is a `.zip` of the folder ([`listingZip.ts`](../../../src/lib/listingZip.ts), `fflate`); the API adds `extraFiles` and serves each at `/files/<path>`; the CLI installs them beside the main file.                                 |

## CLI

`mdstore add` downloads every extra file, checks each against its `sha256` and writes it beside the main file (for a skill, inside `.claude/skills/<name>/`). Every overwrite is confirmed before anything is written. The lockfile records them in `extra_files`; `update` refreshes them and removes the ones a new version dropped while they are unedited. An agent with extra files needs `--path`: an agents folder reads every `.md` in it as an agent.

## Not built yet

- Non-Markdown files (scripts, JSON, templates).
- `publish-prompt-test.ps1` sends the main file's hash; for a multi-file listing publish with `-Revision <n>`, or teach the script `listing_sha256`.
- Updating one file of a folder without picking the whole folder again.
