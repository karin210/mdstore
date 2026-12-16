# UI / UX Overview

## Product Visual Direction

`mdstore` uses an editor- and Markdown-inspired aesthetic centered on clarity, code legibility, and verifiable prompt results:

- **Brand color:** Deep muted teal `#31606b` (lifted to `#7db9c5` in dark mode), paired with teal-tinted off-white / near-black surfaces and a burnt-orange complement (`#c2410c` / `#ff9466`) for warnings and helper accents.
- **Document metaphor:** Multi-section pages render with a Markdown-style outline (`RouteIndex` showing `home.md`, `upload.md`, `prompt.md`, `profile.md` with `#` / `##` heading markers), and the hero leads with a live code/Markdown aesthetic (`MarkdownField`).
- **Source of truth:** All design tokens, reset, typography, and motion rules live in [`src/styles/globals.css`](../../src/styles/globals.css).

## Primary User Goals

1. **Discover & evaluate prompts:** Browse popular/filtered listings, inspect output screenshots (`OutputExamples`), check staff-measured `TestedModels` + `UsagePerformance`, read the rendered `.md` file, and download it (installing with `npx mdstore add <slug>` is hidden until the CLI is on npm).
2. **Author & refine prompts:** Submit `.md` files and output screenshots from `/upload`, inspect live formatting in `/upload/preview`, and collaborate through pull-request-style reviews (`/prompts/[slug]/review`).
3. **Curate & verify (staff/admins):** Review queue (`/reviews`), suggest line edits, publish empirical test runs, translate listings/files, and approve revisions.

## Focused UI/UX Docs

- [Visual Foundations](visual-foundations.md)
- [Reusable Components](components.md)
- [Navigation & Layout](navigation.md)
- [User Flows](user-flows.md)
