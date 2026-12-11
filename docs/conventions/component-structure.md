# Component & Code Structure

## Imports & Modules

- **Path alias:** Always use `@/*` (`-> src/*`) in the Next.js app, never relative `../` imports. (`packages/cli` uses relative imports because it is a separate workspace.)
- **Server-only guard:** Server data loaders, Supabase server clients, and actions import `"server-only"` (or `"use server"`).
- **Validation & Form Classes:** Shared validation rules live once in `src/lib/validation/` (used by both client forms and Zod server schemas). Complex multi-field form state lives in `src/lib/forms/` (`BaseForm`, `credentialForms`, `PromptPostForm`).
- **Component folder rule:** One component per folder (`src/components/<feature>/<ComponentName>/<ComponentName>.tsx`), with no feature-level `shared/` folders inside `src/components/<feature>/`.
- **TypeScript strictness:** Explicit return types on functions, strict mode (`no any`), semicolons, `printWidth: 120`, LF line endings.

## Shared Rendering Parity

- Keep [`PromptListing`](../../src/components/prompt-detail/PromptListing/PromptListing.tsx) synchronous and free of server imports so `/prompts/[slug]` (Server Component) and `/upload/preview` (Client Component) render identical markup.
- Every multi-section route (`/`, `/upload`, `/upload/preview`, `/prompts/[slug]`, `/profile`) renders `<main>` via [`RouteIndexLayout`](../../src/components/shared/RouteIndexLayout/RouteIndexLayout.tsx). Single-block routes (`/login`, `/my-prompts`, `/reviews`, `/prompts/[slug]/review`, `/invite/[token]`, `not-found`) use `<main>` directly without a route index.
