-- Immediate publishing: an author may publish a prompt without the review step.
--
--   publish now  -> status = 'published'  (visible to everyone at once, with no test data or tested badge)
--   ask for review -> status = 'pending'  (the existing flow: an admin tests it and approves it)
--
-- A published post still gets review #1 (and revision #1, at once live), but that review is born closed
-- with the status 'published' rather than 'open', so it never enters the admin queue. The post can be sent
-- to review later: pushing a revision opens review #2 against the live version, and approving it sets the
-- post back to 'approved' with the tested data. The listing hides the test sections while the post is
-- published (is_tested is false); once approved with test runs they show and the card gets the badge.
--
--   MD403 not an admin (or, for translations, not an author of the live post)
--   MD404 unknown post or revision   MD422 invalid input

-- ---------------------------------------------------------------------------
-- 1. Statuses
-- ---------------------------------------------------------------------------

alter table public.posted_prompts drop constraint posted_prompts_status_check;
alter table public.posted_prompts
  add constraint posted_prompts_status_check
  check (status in ('pending', 'approved', 'published', 'rejected', 'withdrawn'));

alter table public.prompt_reviews drop constraint prompt_reviews_status_check;
alter table public.prompt_reviews
  add constraint prompt_reviews_status_check
  check (status in ('open', 'changes_requested', 'approved', 'published', 'rejected', 'withdrawn'));

-- ---------------------------------------------------------------------------
-- 2. A published post is public, and authors may insert it
-- ---------------------------------------------------------------------------

drop policy "Approved prompts are public, authors see their own, admins see all" on public.posted_prompts;
create policy "Live prompts are public, authors see their own, admins see all"
  on public.posted_prompts for select
  to anon, authenticated
  using (
    status in ('approved', 'published')
    or (select auth.uid()) = author_id
    or public.is_post_author(id)
    or public.is_admin()
  );

-- Same policy as in 20261203020000_add_file_translations.sql, plus the choice between the two statuses.
-- A new post cannot point at a revision: the trigger below sets it when it publishes at once.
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
  );

-- ---------------------------------------------------------------------------
-- 3. Review #1 of a published post is born closed
-- ---------------------------------------------------------------------------

-- Same body as in 20261124000000_add_output_examples.sql plus the status: for a published post, review #1
-- is recorded as published (closed by its author) and revision #1 becomes live at once, so the post's
-- listing fields, output examples, file and translations all come from it.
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
    content, preview_line_count
  )
  values (
    new.id, v_review_id, 1, new.author_id, new.kind, new.file_name, new.title, new.tagline, new.summary,
    new.category, new.meant_for, new.highlights, new.usage_steps, new.works_with, new.tested_models,
    new.recommended_models, new.output_examples, new.content, new.preview_line_count
  )
  returning id into v_revision_id;

  if new.status = 'published' then
    update public.posted_prompts set live_revision_id = v_revision_id where id = new.id;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Ratings, the popular list and test runs treat published as live
-- ---------------------------------------------------------------------------

-- Same body as in 20261121000000_add_prompt_ratings.sql, with published posts rateable.
create or replace function public.rate_prompt(p_slug text, p_stars smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_post_id uuid;
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = 'MD401';
  end if;
  if p_stars is not null and p_stars not between 1 and 5 then
    raise exception 'Stars must be between 1 and 5' using errcode = 'MD422';
  end if;

  -- Locks the post, so concurrent ratings recompute its totals one after the other.
  select id into v_post_id
  from public.posted_prompts
  where slug = p_slug and status in ('approved', 'published')
  for update;
  if v_post_id is null then
    raise exception 'Prompt not found' using errcode = 'MD404';
  end if;
  if public.is_post_author(v_post_id) then
    raise exception 'Authors can''t rate their own prompt' using errcode = 'MD403';
  end if;

  -- The ratings trigger updates the post's totals.
  if p_stars is null then
    delete from public.prompt_ratings where post_id = v_post_id and user_id = v_user;
  else
    insert into public.prompt_ratings (post_id, user_id, stars)
    values (v_post_id, v_user, p_stars)
    on conflict (post_id, user_id) do update set stars = excluded.stars, updated_at = now();
  end if;
end;
$$;

-- Same body as in 20261122000000_add_popular_prompts.sql, with published posts ranked too.
create or replace function public.popular_prompts(p_limit integer default 6)
returns setof public.posted_prompts
language sql
stable
set search_path = ''
as $$
  select *
  from public.posted_prompts
  where status in ('approved', 'published')
  order by
    rating_sum::numeric / nullif(rating_count, 0) desc nulls last,
    created_at desc
  limit least(greatest(p_limit, 0), 50);
$$;

-- Same body as in 20261202000000_add_tested_version.sql, with published posts counted as live: the staff
-- may test the live revision of a published post, and its version then updates.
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
      and encode(extensions.digest(content, 'sha256'), 'hex') = lower(p_content_sha256)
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

-- ---------------------------------------------------------------------------
-- 5. The author of a live post may save its translations
-- ---------------------------------------------------------------------------

-- Same body as in 20261203010000_add_listing_translations.sql, but authors may translate their own live
-- revision too. Publishing at once translates the listing in the same request (after the response), and
-- that runs under the author's session, not an admin's. A revision that is not the live one of the
-- caller's own post still needs an admin (manual translations made on the review page).
create or replace function public.save_listing_translations(p_revision_id uuid, p_translations jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_id uuid;
begin
  if jsonb_typeof(p_translations) is distinct from 'object' or octet_length(p_translations::text) > 65536 then
    raise exception 'Translations must be a JSON object of up to 64 KB' using errcode = 'MD422';
  end if;

  select post_id into v_post_id from public.prompt_revisions where id = p_revision_id;
  if v_post_id is null then
    raise exception 'Revision not found' using errcode = 'MD404';
  end if;

  if not (
    public.is_admin()
    or exists (
      select 1 from public.posted_prompts p
      where p.id = v_post_id
        and p.live_revision_id = p_revision_id
        and public.is_post_author(p.id)
    )
  ) then
    raise exception 'Only the post''s authors or an admin save its translations' using errcode = 'MD403';
  end if;

  update public.prompt_revisions set translations = p_translations where id = p_revision_id;
  update public.posted_prompts set translations = p_translations where live_revision_id = p_revision_id;
  return found;
end;
$$;

revoke execute on function public.save_listing_translations(uuid, jsonb) from public, anon;
grant execute on function public.save_listing_translations(uuid, jsonb) to authenticated;
