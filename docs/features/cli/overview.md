# Feature: `mdstore` CLI

Status: first phase in place (free skills and agents only). User-facing guide: [`packages/cli/README.md`](../../../packages/cli/README.md).

## Overview

The `mdstore` package ([`packages/cli/`](../../../packages/cli/package.json)) is an npm workspace with **zero runtime dependencies** (Node 24 built-ins only: `node:util` `parseArgs`, `fetch`, `node:crypto`). It installs `skill` and `agent` listings from the public `/api/v1/prompts` endpoints into AI coding tool directories and tracks them in `mdstore.lock.json`. Prompts (`kind = "prompt"`) are refused with instructions to copy or download from the website.

## Modules (`packages/cli/src/`)

| File                                   | Responsibility                                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `cli.ts`, `*Command.ts`                | Argument parsing and `add`, `search`, `list`, `outdated`, `update` commands                          |
| `api.ts`                               | HTTP client for `/api/v1/prompts*` (base URL: `MDSTORE_API_URL` or `production_url` in `config.ts`)  |
| `validation.ts`, `kinds.ts`            | Validates API responses, slugs, filenames, and keeps `kinds` synced with `prompt_kinds`              |
| `targets.ts`                           | `(kind × tool)` install path matrix (`install_targets`) and project marker detection (`detect_tool`) |
| `install.ts`, `confirm.ts`             | Downloads, verifies SHA-256, prompts before overwriting local edits (unless `--yes`), writes file    |
| `paths.ts`                             | Enforces project-root containment (including symlinks)                                               |
| `hash.ts`, `version.ts`, `lockfile.ts` | UTF-8 SHA-256 hashing, 1–3 part version comparison, `mdstore.lock.json` persistence                  |

## Install Targets Matrix (`install_targets`)

| Tool (`--tool`) | Detected From                      | Skill Path                         | Agent Path                 |
| --------------- | ---------------------------------- | ---------------------------------- | -------------------------- |
| `claude`        | `.claude/`, `CLAUDE.md`            | `.claude/skills/<name>/SKILL.md`   | `.claude/agents/<name>.md` |
| `cursor`        | `.cursor/`                         | `.cursor/skills/<name>/SKILL.md`   | —                          |
| `copilot`       | `.github/copilot-instructions.md`  | `.github/skills/<name>/SKILL.md`   | —                          |
| `opencode`      | `.opencode/`                       | `.opencode/skills/<name>/SKILL.md` | —                          |
| `aider`         | `CONVENTIONS.md`, `.aider*`        | —                                  | —                          |
| `agents`        | `AGENTS.md`, `.agents/` (fallback) | `.agents/skills/<name>/SKILL.md`   | —                          |
| `codex`, `zed`  | Never auto-detected (use `--tool`) | `.agents/skills/<name>/SKILL.md`   | —                          |

`--path <file>` overrides the target for any tool (subject to project-root containment).

## Trying Locally

```powershell
npm run build; npm run start
npm run cli:build
$env:MDSTORE_API_URL = "http://localhost:3000"
node packages/cli/dist/cli.js search forms
```

## Sub-Topics

- [CLI Pending Work & Open Decisions](pending/overview.md)
