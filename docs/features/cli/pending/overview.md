# CLI & Public API: Pending Work

## Before Production Release / npm Publish

1. **Apply pending database migrations** (`npm run db:push -- --remote` and `npm run db:types`) so production DB has `version`, `agent` kind, collaborative reviews, test runs, and translations.
2. **Verify Vercel file tracing** for `./content/prompts/**/*` if catalogue listings are added.
3. **npm package setup:** The unscoped `mdstore` name is taken on npm by an unrelated package, so choose a scoped name (`@scope/mdstore`) and update every `npx mdstore` mention; then turn `SHOW_CLI_COMMAND` back on in `PromptListing` so listing pages show the command again. Also choose a license (currently `"UNLICENSED"` in `packages/cli/package.json`), fill `repository`/`homepage`/`keywords`, and add a `prepublishOnly` build+test script.

## Open Decisions

- **`update` exit code:** Currently exits `1` when skipping locally modified, removed, or paid entries; decide if skipping should warn with exit `0`.
- **List pagination & DB search:** `GET /api/v1/prompts` currently caps at `500` posted prompts and filters in memory; move search/pagination to SQL before exceeding 500 posts.
- **Multi-file skills:** Skills are currently a single `SKILL.md`; folder skills need multi-file upload, zip download, and directory installation.
- **Additional tools, global scope & symlink store:** Subagent paths for tools beyond Claude Code, `--global` (`~/`) installs, and a canonical `.agents/skills` store with symlinks.
- **Copy button & API caching/rate-limiting:** Add copy button on listing pages; consider `Cache-Control` headers and Vercel Firewall / rate limits on `/api/v1/*`.

## Later Phases

- Paid prompt delivery via `npx mdstore login` (device-code flow) and authenticated file endpoint.
- `npx mdstore remove <slug>`.
- End-to-end tests running the built CLI against `next start`.
