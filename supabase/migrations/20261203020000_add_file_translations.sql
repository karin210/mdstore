-- Translations of a listing's .md file, added by hand by a reviewer (an admin) on the review page, so the listing
-- page shows the file in the reader's language (docs/translations.md, "The file").
--
-- Shape: { "<locale>": "<the whole translated .md file>" }, e.g. { "es": "# Alineador…" }. '{}' means none: every
-- language shows the original. A language that has one shows it (and downloads it) instead of the original; the
-- API and the CLI always serve the original, which is what the staff tested and what its sha256 describes.
--
-- Like translations, the revision keeps its own copy and approval copies the live revision's onto the post. A new
-- revision starts with none: its file changed, so the old translation would no longer match.
--
--   MD403 not an admin   MD404 unknown revision   MD422 bad language code or file too long

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------

alter table public.prompt_revisions
  add column file_translations jsonb not null default '{}' check (jsonb_typeof(file_translations) = 'object');

alter table public.posted_prompts
  add column file_translations jsonb not null default '{}' check (jsonb_typeof(file_translations) = 'object');

-- Authors insert their own posts; they can't send a file translation with them. Same policy as in
-- 20261203010000_add_listing_translations.sql plus the file translations.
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
    and file_translations = '{}'::jsonb
  );

-- ---------------------------------------------------------------------------
-- 2. Approval: the live revision's file translations become the post's
-- ---------------------------------------------------------------------------

-- Same body as in 20261203010000_add_listing_translations.sql plus the file translations.
create or replace function public.copy_live_revision_models()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version text;
begin
  select r.tested_models, r.recommended_models, r.output_examples, r.translations, r.file_translations, r.version
  into new.tested_models, new.recommended_models, new.output_examples, new.translations, new.file_translations,
    v_version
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
-- 3. Saving or removing a file translation
-- ---------------------------------------------------------------------------

-- Sets a revision's translation of its file into p_locale (a two-letter code; the app checks it is a site
-- language), or removes it when p_content is null or blank. When the revision is live, the post gets it at once.
-- Returns whether the revision is live. Same size limit as the original file.
create function public.save_file_translation(p_revision_id uuid, p_locale text, p_content text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_file_translations jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only admins save file translations' using errcode = 'MD403';
  end if;
  if p_locale is null or p_locale !~ '^[a-z]{2}$' then
    raise exception 'Unknown language code' using errcode = 'MD422';
  end if;
  if char_length(p_content) > 204800 then
    raise exception 'The file is too long' using errcode = 'MD422';
  end if;

  update public.prompt_revisions
  set file_translations = case
    when p_content is null or btrim(p_content) = '' then file_translations - p_locale
    else file_translations || jsonb_build_object(p_locale, p_content)
  end
  where id = p_revision_id
  returning file_translations into v_file_translations;
  if not found then
    raise exception 'Revision not found' using errcode = 'MD404';
  end if;

  update public.posted_prompts set file_translations = v_file_translations where live_revision_id = p_revision_id;
  return found;
end;
$$;

revoke execute on function public.save_file_translation(uuid, text, text) from public, anon;
grant execute on function public.save_file_translation(uuid, text, text) to authenticated;
