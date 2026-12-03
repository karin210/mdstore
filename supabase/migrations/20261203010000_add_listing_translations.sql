-- Machine translations of a listing's text, so each site language shows every approved listing without asking
-- authors to write it twice (docs/translations.md).
--
-- When an admin approves a revision, the site asks Azure AI Translator to translate the revision's text (title,
-- tagline, summary, highlights, suggested use and the screenshot captions; never "meant for") into the site's
-- other languages and saves the result here with save_listing_translations(). Shape:
--   { "source_locale": "es", "locales": { "en": { "title": "…", "tagline": "…", "summary": "…",
--     "highlights": […], "usage_steps": […], "captions": […] } } }
-- '{}' means not translated (yet): the listing shows its original text. The .md file is never machine-translated
-- (see 20261203020000_add_file_translations.sql).
--
-- Like output_examples, the revision keeps its own copy and approval copies the live revision's onto the post,
-- which is what the listing page reads. Only admins write it (through the function); authors can't send one.
--
--   MD403 not an admin   MD404 unknown revision   MD422 not a JSON object, or too large

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------

alter table public.prompt_revisions
  add column translations jsonb not null default '{}' check (jsonb_typeof(translations) = 'object');

alter table public.posted_prompts
  add column translations jsonb not null default '{}' check (jsonb_typeof(translations) = 'object');

-- Authors insert their own posts; they can't send a translation with them. Same policy as in
-- 20261202000000_add_tested_version.sql plus the translations.
drop policy "Signed-in users submit their own prompts for review" on public.posted_prompts;
create policy "Signed-in users submit their own prompts for review"
  on public.posted_prompts for insert
  to authenticated
  with check (
    (select auth.uid()) = author_id
    and status = 'pending'
    and review_note is null
    and reviewed_at is null
    and reviewed_by is null
    and version = '1'
    and translations = '{}'::jsonb
  );

-- ---------------------------------------------------------------------------
-- 2. Approval: the live revision's translations become the post's
-- ---------------------------------------------------------------------------

-- Same body as in 20261202000000_add_tested_version.sql plus the translations. A revision is approved before it
-- is translated, so the post usually gets '{}' here and the translation arrives a few seconds later through
-- save_listing_translations().
create or replace function public.copy_live_revision_models()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version text;
begin
  select r.tested_models, r.recommended_models, r.output_examples, r.translations, r.version
  into new.tested_models, new.recommended_models, new.output_examples, new.translations, v_version
  from public.prompt_revisions r
  where r.id = new.live_revision_id;

  if v_version is not null then
    if old.live_revision_id is not null
      and public.version_parts(v_version) < public.version_parts(old.version) then
      raise exception 'Version % is lower than the live version %', v_version, old.version using errcode = 'MD422';
    end if;
    new.version := v_version;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Saving a translation
-- ---------------------------------------------------------------------------

-- Stores a revision's translations and, when that revision is live, the post's too. Returns whether it was live.
-- The app checks the shape before calling; the database only checks that it is an object of a sane size.
create function public.save_listing_translations(p_revision_id uuid, p_translations jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins save translations' using errcode = 'MD403';
  end if;
  if jsonb_typeof(p_translations) is distinct from 'object' or octet_length(p_translations::text) > 65536 then
    raise exception 'Translations must be a JSON object of up to 64 KB' using errcode = 'MD422';
  end if;

  update public.prompt_revisions set translations = p_translations where id = p_revision_id;
  if not found then
    raise exception 'Revision not found' using errcode = 'MD404';
  end if;

  update public.posted_prompts set translations = p_translations where live_revision_id = p_revision_id;
  return found;
end;
$$;

revoke execute on function public.save_listing_translations(uuid, jsonb) from public, anon;
grant execute on function public.save_listing_translations(uuid, jsonb) to authenticated;
