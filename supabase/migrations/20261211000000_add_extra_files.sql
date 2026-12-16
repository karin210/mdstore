-- A listing can be a folder of Markdown files, not only one: a skill with its supporting files (SKILL.md plus
-- references/forms.md…), or a prompt or an agent that comes with notes it reads.
--
-- The main file stays where it was (file_name, content): the file a prompt is copied from, a skill's SKILL.md, an
-- agent's definition. The other files are `extra_files`, on the revision and the post like the rest of the listing:
--
--   [{ "path": "references/forms.md", "content": "# Forms…" }, …]   (sorted by path; '[]' for a single file)
--
-- Paths are relative to the main file's folder: up to four folders deep, each part starting with a letter or a
-- digit, ending in .md, unique (ignoring case) and never the main file's own name in the folder (SKILL.md for a
-- skill, file_name otherwise). At most 20 files of up to 204800 characters each, and 1048576 characters in all,
-- the main file included.
--
-- Line comments and suggestions name their file: review_comments.file_path, null for the main file. Admins
-- translate each extra file by hand like the main one: extra_file_translations on the revision and the post,
--
--   { "<locale>": { "<path>": "<the whole translated file>" } }
--
-- A listing's identity for the staff's test runs is listing_sha256(): the main file's SHA-256 when there are no
-- extra files (what publish-prompt-test sends today), else the SHA-256 of a manifest of every file's hash.
--
--   MD403 not allowed   MD404 unknown post or revision   MD409 closed or outdated   MD422 invalid input

-- ---------------------------------------------------------------------------
-- 1. Helpers
-- ---------------------------------------------------------------------------

-- Whether p_files is a valid list of extra files for a main file named p_entry_name of p_entry_length characters.
create function public.are_extra_files(p_files jsonb, p_entry_name text, p_entry_length integer)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_file jsonb;
  v_path text;
  v_content text;
  v_paths text[] := '{}';
  v_total bigint := coalesce(p_entry_length, 0);
begin
  if jsonb_typeof(p_files) is distinct from 'array' or jsonb_array_length(p_files) > 20 then
    return false;
  end if;
  for v_file in select value from jsonb_array_elements(p_files) loop
    if jsonb_typeof(v_file) <> 'object'
      or (select count(*) from jsonb_object_keys(v_file)) <> 2
      or jsonb_typeof(v_file -> 'path') is distinct from 'string'
      or jsonb_typeof(v_file -> 'content') is distinct from 'string' then
      return false;
    end if;
    v_path := v_file ->> 'path';
    v_content := v_file ->> 'content';
    if char_length(v_path) > 160
      or v_path !~ '^([A-Za-z0-9][A-Za-z0-9._-]*/){0,4}[A-Za-z0-9][A-Za-z0-9._-]*\.[mM][dD]$'
      or lower(v_path) = lower(coalesce(p_entry_name, ''))
      or lower(v_path) = any (v_paths)
      or char_length(v_content) > 204800
      or btrim(v_content, E' \t\r\n') = '' then
      return false;
    end if;
    v_paths := v_paths || lower(v_path);
    v_total := v_total + char_length(v_content);
  end loop;
  return v_total <= 1048576;
end;
$$;

-- The main file's name inside the listing's folder: a skill's entry is always SKILL.md.
create function public.entry_file_name(p_kind text, p_file_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_kind = 'skill' then 'SKILL.md' else p_file_name end;
$$;

-- One file of a listing by path: the main file for null, an extra file otherwise; null when there is none.
create function public.listing_file(p_content text, p_extra_files jsonb, p_path text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_path is null then p_content
    else (select f ->> 'content' from jsonb_array_elements(p_extra_files) f where f ->> 'path' = p_path limit 1)
  end;
$$;

-- The listing's identity: the main file's SHA-256 (lowercase hex) when it has no extra files; else the SHA-256 of
-- the manifest "<main file's hash>\n" followed by "<file's hash> <path>\n" for each extra file in path order (byte
-- order). src/lib/listingFiles.ts computes the same; keep the two in step.
create function public.listing_sha256(p_content text, p_extra_files jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(jsonb_array_length(p_extra_files), 0) = 0 then encode(extensions.digest(p_content, 'sha256'), 'hex')
    else encode(
      extensions.digest(
        encode(extensions.digest(p_content, 'sha256'), 'hex') || E'\n'
          || (
            select string_agg(
              encode(extensions.digest(f ->> 'content', 'sha256'), 'hex') || ' ' || (f ->> 'path'),
              E'\n' order by (f ->> 'path') collate "C"
            )
            from jsonb_array_elements(p_extra_files) f
          )
          || E'\n',
        'sha256'
      ),
      'hex'
    )
  end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Columns
-- ---------------------------------------------------------------------------

alter table public.prompt_revisions
  add column extra_files jsonb not null default '[]',
  add column extra_file_translations jsonb not null default '{}'
    check (jsonb_typeof(extra_file_translations) = 'object');
alter table public.prompt_revisions
  add constraint prompt_revisions_extra_files_check
    check (public.are_extra_files(extra_files, public.entry_file_name(kind, file_name), char_length(content)));

alter table public.posted_prompts
  add column extra_files jsonb not null default '[]',
  add column extra_file_translations jsonb not null default '{}'
    check (jsonb_typeof(extra_file_translations) = 'object');
alter table public.posted_prompts
  add constraint posted_prompts_extra_files_check
    check (public.are_extra_files(extra_files, public.entry_file_name(kind, file_name), char_length(content)));

alter table public.review_comments
  add column file_path text check (char_length(file_path) <= 160),
  add constraint review_comments_file_path_revision_check check (file_path is null or revision_id is not null);

-- Authors insert their own posts with their extra files, but no translation of them. Same policy as in
-- 20261204000000_add_immediate_publishing.sql plus extra_file_translations.
drop policy "Signed-in users submit their own prompts for review" on public.posted_prompts;
create policy "Signed-in users submit their own prompts for review"
  on public.posted_prompts for insert
  to authenticated
  with check (
    (select auth.uid()) = author_id
    and status in ('pending', 'published')
    and live_revision_id is null
    and review_note is null
    and reviewed_at is null
    and reviewed_by is null
    and version = '1'
    and translations = '{}'::jsonb
    and file_translations = '{}'::jsonb
    and extra_file_translations = '{}'::jsonb
  );

-- ---------------------------------------------------------------------------
-- 3. Revisions carry the extra files
-- ---------------------------------------------------------------------------

-- Same body as in 20261204000000_add_immediate_publishing.sql plus the extra files on revision 1.
create or replace function public.start_post_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_review_id uuid;
  v_revision_id uuid;
begin
  insert into public.post_authors (post_id, user_id, role) values (new.id, new.author_id, 'owner');

  insert into public.prompt_reviews (post_id, number, opened_by, status, closed_at, closed_by)
  values (
    new.id,
    1,
    new.author_id,
    case when new.status = 'published' then 'published' else 'open' end,
    case when new.status = 'published' then now() else null end,
    case when new.status = 'published' then new.author_id else null end
  )
  returning id into v_review_id;

  insert into public.prompt_revisions (
    post_id, review_id, number, created_by, kind, file_name, title, tagline, summary, category,
    meant_for, highlights, usage_steps, works_with, tested_models, recommended_models, output_examples,
    content, preview_line_count, extra_files
  )
  values (
    new.id, v_review_id, 1, new.author_id, new.kind, new.file_name, new.title, new.tagline, new.summary,
    new.category, new.meant_for, new.highlights, new.usage_steps, new.works_with, new.tested_models,
    new.recommended_models, new.output_examples, new.content, new.preview_line_count, new.extra_files
  )
  returning id into v_revision_id;

  if new.status = 'published' then
    update public.posted_prompts set live_revision_id = v_revision_id where id = new.id;
  end if;
  return null;
end;
$$;

-- Same body as in 20261124000000_add_output_examples.sql plus p_extra_files, checked here so a bad list answers
-- MD422 rather than a constraint error.
drop function public.push_revision(
  uuid, text, text, text, text, text, text, text[], text[], text[], text[], text, integer, text, text[], text[], jsonb
);

create function public.push_revision(
  p_post_id uuid,
  p_kind text,
  p_file_name text,
  p_title text,
  p_tagline text,
  p_summary text,
  p_category text,
  p_meant_for text[],
  p_highlights text[],
  p_usage_steps text[],
  p_works_with text[],
  p_content text,
  p_preview_line_count integer,
  p_note text default null,
  p_tested_models text[] default '{}',
  p_recommended_models text[] default '{}',
  p_output_examples jsonb default '[]',
  p_extra_files jsonb default '[]'
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_profile();
  v_post public.posted_prompts;
  v_review public.prompt_reviews;
  v_number integer;
  v_note text := nullif(btrim(p_note), '');
  v_extra_files jsonb := coalesce(p_extra_files, '[]');
begin
  if not public.is_post_author(p_post_id) then
    raise exception 'Only the post''s authors can push revisions' using errcode = 'MD403';
  end if;
  if char_length(v_note) > 5000 then
    raise exception 'The note is too long' using errcode = 'MD422';
  end if;
  if not public.are_extra_files(v_extra_files, public.entry_file_name(p_kind, p_file_name), char_length(p_content)) then
    raise exception 'The listing''s files are not valid' using errcode = 'MD422';
  end if;

  -- Locks the post so two authors pushing at once get consecutive numbers.
  select * into v_post from public.posted_prompts where id = p_post_id for update;
  if v_post.status in ('rejected', 'withdrawn') then
    raise exception 'This post is closed' using errcode = 'MD409';
  end if;

  select * into v_review
  from public.prompt_reviews
  where post_id = p_post_id and status in ('open', 'changes_requested');

  if found then
    update public.prompt_reviews set status = 'open' where id = v_review.id;
  else
    insert into public.prompt_reviews (post_id, number, opened_by, base_revision_id)
    values (
      p_post_id,
      (select coalesce(max(number), 0) + 1 from public.prompt_reviews where post_id = p_post_id),
      v_user,
      v_post.live_revision_id
    )
    returning * into v_review;
  end if;

  select coalesce(max(number), 0) + 1 into v_number from public.prompt_revisions where post_id = p_post_id;

  insert into public.prompt_revisions (
    post_id, review_id, number, created_by, kind, file_name, title, tagline, summary, category,
    meant_for, highlights, usage_steps, works_with, tested_models, recommended_models, output_examples,
    content, preview_line_count, extra_files
  )
  values (
    p_post_id, v_review.id, v_number, v_user, p_kind, p_file_name, p_title, p_tagline, p_summary, p_category,
    p_meant_for, p_highlights, p_usage_steps, p_works_with, p_tested_models, p_recommended_models,
    p_output_examples, p_content, p_preview_line_count, v_extra_files
  );

  -- A post that was never approved shows its latest revision (to its authors and admins).
  if v_post.status = 'pending' then
    update public.posted_prompts
    set kind = p_kind, file_name = p_file_name, title = p_title, tagline = p_tagline, summary = p_summary,
        category = p_category, meant_for = p_meant_for, highlights = p_highlights, usage_steps = p_usage_steps,
        works_with = p_works_with, tested_models = p_tested_models, recommended_models = p_recommended_models,
        output_examples = p_output_examples, content = p_content, preview_line_count = p_preview_line_count,
        extra_files = v_extra_files
    where id = p_post_id;
  end if;

  if v_note is not null then
    insert into public.review_comments (review_id, post_id, author_id, body)
    values (v_review.id, p_post_id, v_user, v_note);
  end if;

  return v_number;
end;
$$;

revoke execute on function public.push_revision(
  uuid, text, text, text, text, text, text, text[], text[], text[], text[], text, integer, text, text[], text[], jsonb,
  jsonb
) from public, anon;
grant execute on function public.push_revision(
  uuid, text, text, text, text, text, text, text[], text[], text[], text[], text, integer, text, text[], text[], jsonb,
  jsonb
) to authenticated;

-- Approval makes a revision live (decide_review sets live_revision_id; trigger posted_prompts_copy_live_models).
-- Same body as in 20261203020000_add_file_translations.sql plus the extra files and their translations, so
-- decide_review itself needs no change.
create or replace function public.copy_live_revision_models()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version text;
begin
  select r.tested_models, r.recommended_models, r.output_examples, r.translations, r.file_translations, r.version,
    r.extra_files, r.extra_file_translations
  into new.tested_models, new.recommended_models, new.output_examples, new.translations, new.file_translations,
    v_version, new.extra_files, new.extra_file_translations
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
-- 4. Line comments and suggestions name their file
-- ---------------------------------------------------------------------------

-- Same as in 20261126000000_add_line_suggestions.sql plus p_file_path: the line is in that file of the revision
-- (or of the one it is compared with, on the old side). Null is the main file.
drop function public.add_review_comment(uuid, text, uuid, integer, text, text[], integer);

create function public.add_review_comment(
  p_review_id uuid,
  p_body text,
  p_revision_id uuid default null,
  p_line_number integer default null,
  p_line_side text default 'new',
  p_suggestion text[] default null,
  p_line_end integer default null,
  p_file_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_profile();
  v_review public.prompt_reviews;
  v_revision public.prompt_revisions;
  v_file public.prompt_revisions;
  v_text text;
  v_body text := btrim(coalesce(p_body, ''));
  v_side text := coalesce(p_line_side, 'new');
  v_is_suggestion boolean := p_suggestion is not null;
  v_line_end integer := coalesce(p_line_end, p_line_number);
  v_lines text[];
  v_comment_id uuid;
begin
  select * into v_review from public.prompt_reviews where id = p_review_id;
  if not found or not (public.is_post_author(v_review.post_id) or public.is_admin()) then
    raise exception 'Review not found' using errcode = 'MD404';
  end if;
  if v_review.status not in ('open', 'changes_requested') then
    raise exception 'This review is closed' using errcode = 'MD409';
  end if;
  if char_length(v_body) > 5000 or (char_length(v_body) = 0 and not v_is_suggestion) then
    raise exception 'A comment needs 1 to 5000 characters' using errcode = 'MD422';
  end if;
  if (p_revision_id is null) <> (p_line_number is null) then
    raise exception 'A line comment needs both a revision and a line' using errcode = 'MD422';
  end if;
  if p_file_path is not null and p_revision_id is null then
    raise exception 'Only a line comment names a file' using errcode = 'MD422';
  end if;
  if v_side not in ('new', 'old') or (p_revision_id is null and v_side <> 'new') then
    raise exception 'A line comment is on the new or the old side of a revision' using errcode = 'MD422';
  end if;
  if v_is_suggestion and (p_revision_id is null or v_side <> 'new') then
    raise exception 'A suggestion changes lines of a revision''s own file' using errcode = 'MD422';
  end if;
  if p_line_end is not null and (not v_is_suggestion or p_line_end < p_line_number) then
    raise exception 'Only a suggestion spans lines, from the first to the last' using errcode = 'MD422';
  end if;
  if v_is_suggestion and (
    array_position(p_suggestion, null) is not null
    or char_length(array_to_string(p_suggestion, E'\n')) > 204800
  ) then
    raise exception 'The suggestion is not valid' using errcode = 'MD422';
  end if;

  if p_revision_id is not null then
    select * into v_revision from public.prompt_revisions where id = p_revision_id and review_id = p_review_id;
    if not found then
      raise exception 'That revision is not part of this review' using errcode = 'MD422';
    end if;

    v_file := v_revision;
    if v_side = 'old' then
      select * into v_file from public.prompt_revisions
        where review_id = p_review_id and number < v_revision.number
        order by number desc
        limit 1;
      if not found then
        select * into v_file from public.prompt_revisions where id = v_review.base_revision_id;
      end if;
      if not found then
        raise exception 'That revision has nothing to compare with' using errcode = 'MD422';
      end if;
    end if;

    v_text := public.listing_file(v_file.content, v_file.extra_files, p_file_path);
    if v_text is null then
      raise exception 'That file is not in the revision' using errcode = 'MD422';
    end if;
    if p_line_number < 1 or v_line_end > public.count_file_lines(v_text) then
      raise exception 'That line is not in the file' using errcode = 'MD422';
    end if;

    if v_is_suggestion then
      v_lines := public.split_file_lines(v_text);
      if v_lines[p_line_number:v_line_end] = p_suggestion then
        raise exception 'The suggestion changes nothing' using errcode = 'MD422';
      end if;
    end if;
  end if;

  insert into public.review_comments (
    review_id, post_id, author_id, body, revision_id, line_number, line_side, suggestion, line_end, suggestion_state,
    file_path
  )
  values (
    p_review_id, v_review.post_id, v_user, nullif(v_body, ''), p_revision_id, p_line_number, v_side, p_suggestion,
    case when v_is_suggestion and v_line_end > p_line_number then v_line_end end,
    case when v_is_suggestion then 'pending' end,
    p_file_path
  )
  returning id into v_comment_id;
  return v_comment_id;
end;
$$;

-- Same as in 20261126000000_add_line_suggestions.sql, but each suggestion changes its own file: the changes are
-- grouped by file, each file is changed from the bottom up, and the new revision keeps every other file as it was.
-- A suggestion whose file is no longer in the latest revision is outdated.
create or replace function public.apply_suggestions(p_review_id uuid, p_suggestions jsonb, p_note text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_profile();
  v_review public.prompt_reviews;
  v_latest public.prompt_revisions;
  v_suggestion public.review_comments;
  v_item jsonb;
  v_lines text[];
  v_file text[];
  v_original text[];
  v_target text;
  v_has_final_newline boolean;
  v_content text;
  v_extra_files jsonb;
  v_text text;
  v_path_key text;
  v_start integer;
  v_number integer;
  v_new_revision_id uuid;
  v_changes jsonb := '[]';
  v_change jsonb;
  v_previous_start integer;
begin
  select * into v_review from public.prompt_reviews where id = p_review_id;
  if not found or not (public.is_post_author(v_review.post_id) or public.is_admin()) then
    raise exception 'Review not found' using errcode = 'MD404';
  end if;
  if not public.is_post_author(v_review.post_id) then
    raise exception 'Only the post''s authors accept suggestions' using errcode = 'MD403';
  end if;

  -- Same lock as push_revision, taken first so nobody pushes between reading the files and applying.
  perform 1 from public.posted_prompts where id = v_review.post_id for update;
  select * into v_review from public.prompt_reviews where id = p_review_id;
  if v_review.status not in ('open', 'changes_requested') then
    raise exception 'This review is closed' using errcode = 'MD409';
  end if;
  if jsonb_typeof(p_suggestions) is distinct from 'array' or jsonb_array_length(p_suggestions) = 0 then
    raise exception 'Choose at least one suggestion' using errcode = 'MD422';
  end if;

  select * into v_latest from public.prompt_revisions where review_id = p_review_id order by number desc limit 1;

  -- Each suggestion: where its lines are in the latest revision's copy of its file, and what replaces them.
  for v_item in select value from jsonb_array_elements(p_suggestions) loop
    select * into v_suggestion
    from public.review_comments
    where id = (v_item ->> 'id')::uuid and review_id = p_review_id and suggestion is not null
    for update;
    if not found then
      raise exception 'Suggestion not found' using errcode = 'MD422';
    end if;
    if v_suggestion.suggestion_state <> 'pending' then
      raise exception 'That suggestion was already answered' using errcode = 'MD409';
    end if;
    if exists (select 1 from jsonb_array_elements(v_changes) c where c ->> 'id' = v_suggestion.id::text) then
      raise exception 'A suggestion is listed twice' using errcode = 'MD422';
    end if;

    select (public.split_file_lines(public.listing_file(content, extra_files, v_suggestion.file_path)))
      [v_suggestion.line_number:coalesce(v_suggestion.line_end, v_suggestion.line_number)]
    into v_original
    from public.prompt_revisions
    where id = v_suggestion.revision_id;
    v_target := public.listing_file(v_latest.content, v_latest.extra_files, v_suggestion.file_path);
    v_start := case
      when v_target is null then null
      else public.locate_suggestion(v_original, v_suggestion.line_number, public.split_file_lines(v_target))
    end;
    if v_start is null then
      raise exception 'That suggestion is outdated: its lines changed' using errcode = 'MD409';
    end if;

    if v_item ? 'lines' then
      if jsonb_typeof(v_item -> 'lines') <> 'array'
        or exists (select 1 from jsonb_array_elements(v_item -> 'lines') l where jsonb_typeof(l) <> 'string') then
        raise exception 'Edited lines must be text' using errcode = 'MD422';
      end if;
      v_lines := array(select jsonb_array_elements_text(v_item -> 'lines'));
    else
      v_lines := v_suggestion.suggestion;
    end if;

    v_changes := v_changes || jsonb_build_object(
      'id', v_suggestion.id,
      'path', v_suggestion.file_path,
      'start', v_start,
      'end', v_start + cardinality(v_original) - 1,
      'lines', to_jsonb(v_lines),
      'edited', v_item ? 'lines' and v_lines is distinct from v_suggestion.suggestion
    );
  end loop;

  v_content := v_latest.content;
  v_extra_files := v_latest.extra_files;

  -- One file at a time ('' stands for the main file: no extra file has an empty path).
  for v_path_key in select distinct coalesce(value ->> 'path', '') from jsonb_array_elements(v_changes) loop
    v_text := public.listing_file(v_content, v_extra_files, nullif(v_path_key, ''));
    v_file := public.split_file_lines(v_text);
    v_has_final_newline := replace(v_text, E'\r\n', E'\n') ~ E'\n$';
    v_previous_start := null;

    -- Applied from the bottom of the file up, so the line numbers of the changes still to apply hold.
    -- Sorted that way, each change must end above the start of the one applied before it.
    for v_change in
      select value from jsonb_array_elements(v_changes)
      where coalesce(value ->> 'path', '') = v_path_key
      order by (value ->> 'start')::integer desc
    loop
      if v_previous_start is not null and (v_change ->> 'end')::integer >= v_previous_start then
        raise exception 'Two suggestions change the same lines' using errcode = 'MD422';
      end if;
      v_previous_start := (v_change ->> 'start')::integer;
      v_file :=
        v_file[1:(v_change ->> 'start')::integer - 1]
        || array(select jsonb_array_elements_text(v_change -> 'lines'))
        || v_file[(v_change ->> 'end')::integer + 1:];
    end loop;

    v_text := array_to_string(v_file, E'\n') || case when v_has_final_newline then E'\n' else '' end;
    if btrim(v_text, E' \t\n') = '' then
      raise exception 'The file can''t end up empty' using errcode = 'MD422';
    end if;
    if char_length(v_text) > 204800 then
      raise exception 'The file would be too long' using errcode = 'MD422';
    end if;

    if v_path_key = '' then
      v_content := v_text;
    else
      select jsonb_agg(
        case when f ->> 'path' = v_path_key then jsonb_build_object('path', f ->> 'path', 'content', v_text) else f end
        order by position
      )
      into v_extra_files
      from jsonb_array_elements(v_extra_files) with ordinality as files(f, position);
    end if;
  end loop;

  v_number := public.push_revision(
    v_latest.post_id, v_latest.kind, v_latest.file_name, v_latest.title, v_latest.tagline, v_latest.summary,
    v_latest.category, v_latest.meant_for, v_latest.highlights, v_latest.usage_steps, v_latest.works_with,
    v_content, v_latest.preview_line_count, p_note, v_latest.tested_models, v_latest.recommended_models,
    v_latest.output_examples, v_extra_files
  );
  select id into v_new_revision_id from public.prompt_revisions where post_id = v_latest.post_id and number = v_number;

  update public.review_comments c
  set suggestion_state = 'accepted',
      applied_suggestion = case
        when (ch ->> 'edited')::boolean then array(select jsonb_array_elements_text(ch -> 'lines'))
      end,
      applied_revision_id = v_new_revision_id,
      resolved_by = v_user,
      resolved_at = now()
  from jsonb_array_elements(v_changes) ch
  where c.id = (ch ->> 'id')::uuid;

  return v_number;
end;
$$;

-- Same as in 20261126000000_add_line_suggestions.sql, but the reply joins the suggestion's line thread in its file.
create or replace function public.reject_suggestion(p_comment_id uuid, p_reply text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_profile();
  v_suggestion public.review_comments;
  v_review public.prompt_reviews;
  v_reply text := nullif(btrim(p_reply), '');
begin
  select * into v_suggestion from public.review_comments where id = p_comment_id and suggestion is not null for update;
  if not found or not (public.is_post_author(v_suggestion.post_id) or public.is_admin()) then
    raise exception 'Suggestion not found' using errcode = 'MD404';
  end if;
  if not public.is_post_author(v_suggestion.post_id) then
    raise exception 'Only the post''s authors answer suggestions' using errcode = 'MD403';
  end if;
  select * into v_review from public.prompt_reviews where id = v_suggestion.review_id;
  if v_review.status not in ('open', 'changes_requested') then
    raise exception 'This review is closed' using errcode = 'MD409';
  end if;
  if v_suggestion.suggestion_state <> 'pending' then
    raise exception 'That suggestion was already answered' using errcode = 'MD409';
  end if;
  if char_length(v_reply) > 5000 then
    raise exception 'The reply is too long' using errcode = 'MD422';
  end if;

  update public.review_comments
  set suggestion_state = 'rejected', resolved_by = v_user, resolved_at = now()
  where id = p_comment_id;

  if v_reply is not null then
    insert into public.review_comments (
      review_id, post_id, author_id, body, revision_id, line_number, line_side, file_path
    )
    values (
      v_suggestion.review_id, v_suggestion.post_id, v_user, v_reply, v_suggestion.revision_id,
      v_suggestion.line_number, 'new', v_suggestion.file_path
    );
  end if;
end;
$$;

revoke execute on function
  public.add_review_comment(uuid, text, uuid, integer, text, text[], integer, text)
from public, anon;
grant execute on function
  public.add_review_comment(uuid, text, uuid, integer, text, text[], integer, text)
to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Translating an extra file
-- ---------------------------------------------------------------------------

-- Same as in 20261203020000_add_file_translations.sql plus p_path: null translates the main file (file_translations),
-- a path translates that extra file (extra_file_translations). Blank content removes the translation.
drop function public.save_file_translation(uuid, text, text);

create function public.save_file_translation(
  p_revision_id uuid,
  p_locale text,
  p_content text,
  p_path text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_revision public.prompt_revisions;
  v_is_blank boolean := p_content is null or btrim(p_content) = '';
  v_translations jsonb;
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

  select * into v_revision from public.prompt_revisions where id = p_revision_id for update;
  if not found then
    raise exception 'Revision not found' using errcode = 'MD404';
  end if;

  if p_path is null then
    v_translations := case
      when v_is_blank then v_revision.file_translations - p_locale
      else v_revision.file_translations || jsonb_build_object(p_locale, p_content)
    end;
    update public.prompt_revisions set file_translations = v_translations where id = p_revision_id;
    update public.posted_prompts set file_translations = v_translations where live_revision_id = p_revision_id;
    return found;
  end if;

  if public.listing_file(v_revision.content, v_revision.extra_files, p_path) is null then
    raise exception 'That file is not in the revision' using errcode = 'MD422';
  end if;
  if v_is_blank then
    v_translations := v_revision.extra_file_translations #- array[p_locale, p_path];
    if v_translations -> p_locale = '{}'::jsonb then
      v_translations := v_translations - p_locale;
    end if;
  else
    v_translations := jsonb_set(
      v_revision.extra_file_translations,
      array[p_locale],
      coalesce(v_revision.extra_file_translations -> p_locale, '{}'::jsonb) || jsonb_build_object(p_path, p_content)
    );
  end if;
  update public.prompt_revisions set extra_file_translations = v_translations where id = p_revision_id;
  update public.posted_prompts set extra_file_translations = v_translations where live_revision_id = p_revision_id;
  return found;
end;
$$;

revoke execute on function public.save_file_translation(uuid, text, text, text) from public, anon;
grant execute on function public.save_file_translation(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Test runs match a listing by all its files
-- ---------------------------------------------------------------------------

-- Same body as in 20261204000000_add_immediate_publishing.sql, but a hash picks the newest revision whose
-- listing_sha256() matches it, so a multi-file listing is matched by all its files. For a single file it is still
-- the file's SHA-256, so publish-prompt-test works unchanged.
create or replace function public.record_test_runs(
  p_slug text,
  p_content_sha256 text,
  p_revision_number integer,
  p_runs jsonb,
  p_version text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_post public.posted_prompts%rowtype;
  v_revision_id uuid;
  v_revision_number integer;
  v_is_live boolean;
  v_run jsonb;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_was_inserted boolean;
begin
  v_user := public.require_profile();
  if not public.is_admin() then
    raise exception 'Only admins publish test runs' using errcode = 'MD403';
  end if;

  select * into v_post from public.posted_prompts where slug = p_slug for update;
  if not found then
    raise exception 'Post not found' using errcode = 'MD404';
  end if;

  if p_revision_number is not null then
    select id, number into v_revision_id, v_revision_number
    from public.prompt_revisions where post_id = v_post.id and number = p_revision_number;
  else
    select id, number into v_revision_id, v_revision_number
    from public.prompt_revisions
    where post_id = v_post.id
      and public.listing_sha256(content, extra_files) = lower(p_content_sha256)
    order by number desc
    limit 1;
  end if;
  if v_revision_id is null then
    raise exception 'No revision matches' using errcode = 'MD404';
  end if;
  v_is_live := v_post.status in ('approved', 'published') and v_post.live_revision_id = v_revision_id;

  if p_version is not null then
    if not public.is_version(p_version) then
      raise exception 'Invalid version %: use one to three numbers separated by dots, like 3.1', p_version
        using errcode = 'MD422';
    end if;
    if v_post.live_revision_id is not null
      and public.version_parts(p_version) < public.version_parts(v_post.version) then
      raise exception 'Version % is lower than the live version %', p_version, v_post.version using errcode = 'MD422';
    end if;
  end if;

  if jsonb_typeof(p_runs) <> 'array' or jsonb_array_length(p_runs) = 0 or jsonb_array_length(p_runs) > 200 then
    raise exception 'Runs must be a list of 1 to 200 runs' using errcode = 'MD422';
  end if;

  for v_run in select * from jsonb_array_elements(p_runs) loop
    begin
      insert into public.prompt_test_runs (
        post_id, revision_id, test_id, scenario, framework, agent, agent_version, model_id, model_name, effort,
        run_date, net_context_growth, total_tokens, duration_minutes, created_by
      ) values (
        v_post.id, v_revision_id, v_run ->> 'test_id', v_run ->> 'scenario', v_run ->> 'framework',
        v_run ->> 'agent', v_run ->> 'agent_version', v_run ->> 'model_id', v_run ->> 'model_name',
        v_run ->> 'effort', (v_run ->> 'run_date')::date, (v_run ->> 'net_context_growth')::integer,
        (v_run ->> 'total_tokens')::bigint, (v_run ->> 'duration_minutes')::integer, v_user
      )
      on conflict (revision_id, test_id) do update set
        scenario = excluded.scenario,
        framework = excluded.framework,
        agent = excluded.agent,
        agent_version = excluded.agent_version,
        model_id = excluded.model_id,
        model_name = excluded.model_name,
        effort = excluded.effort,
        run_date = excluded.run_date,
        net_context_growth = excluded.net_context_growth,
        total_tokens = excluded.total_tokens,
        duration_minutes = excluded.duration_minutes,
        updated_at = now()
      returning (xmax = 0) into v_was_inserted;
    exception
      when not_null_violation or check_violation or invalid_text_representation
        or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
        raise exception 'Invalid run %', coalesce(v_run ->> 'test_id', '(no test_id)') using errcode = 'MD422';
    end;

    if v_was_inserted then
      v_inserted := v_inserted + 1;
    else
      v_updated := v_updated + 1;
    end if;
  end loop;

  if p_version is not null then
    update public.prompt_revisions set version = p_version where id = v_revision_id;
    if v_is_live then
      update public.posted_prompts set version = p_version where id = v_post.id;
    end if;
  end if;

  return jsonb_build_object(
    'revision_number', v_revision_number,
    'version', (select version from public.prompt_revisions where id = v_revision_id),
    'is_live', v_is_live,
    'inserted', v_inserted,
    'updated', v_updated
  );
end;
$$;
