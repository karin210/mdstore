-- Two more categories: `software-architecture` (how a system is split and fits together: modules, layers,
-- boundaries, patterns, design decisions) and `backend` (the server side: APIs, databases, auth, jobs, services).
-- No row moves; the checks only widen. The list must match `promptCategories` in src/data/prompts.ts.

alter table public.posted_prompts drop constraint posted_prompts_category_check;
alter table public.prompt_revisions drop constraint prompt_revisions_category_check;

alter table public.posted_prompts
  add constraint posted_prompts_category_check
  check (category in ('ux-ui', 'frontend', 'code-conventions', 'software-architecture', 'backend'));
alter table public.prompt_revisions
  add constraint prompt_revisions_category_check
  check (category in ('ux-ui', 'frontend', 'code-conventions', 'software-architecture', 'backend'));
