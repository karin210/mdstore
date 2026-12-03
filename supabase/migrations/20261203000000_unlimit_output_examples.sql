-- Output examples: no upper limit on how many screenshots a post or revision lists (it was 6). At least one is
-- still required, by the app; each image keeps the bucket's own limits (2 MB, PNG, JPEG or WebP).
--
-- Same body as in 20261124000000_add_output_examples.sql without the `jsonb_array_length(p_examples) <= 6` check.
-- The check constraints on posted_prompts and prompt_revisions call this function, so they loosen with it; every
-- existing row already passes.

create or replace function public.are_output_examples(p_examples jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    jsonb_typeof(p_examples) = 'array'
    and not exists (
      select 1
      from jsonb_array_elements(p_examples) as example
      where jsonb_typeof(example) <> 'object'
        or jsonb_typeof(example -> 'path') is distinct from 'string'
        or jsonb_typeof(example -> 'caption') is distinct from 'string'
        or (example ->> 'path') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
        or char_length(example ->> 'caption') > 120
    );
$$;
