-- A post's version is the version the staff tested: "3.1", not a counter.
--
-- The staff test each version of a prompt in mdstore-tests under a folder named after it (tests\v3.1) and publish
-- its runs with `publish-prompt-test -Version v3.1`, which now sends the version too. record_test_runs stores it on
-- the revision the runs went to, and approval copies the live revision's version onto the post, which the listing
-- page and the CLI show. A revision approved without a tested version keeps the post's version (1 for a new post).
--
-- A version is one to three dot-separated whole numbers without leading zeros (1, 3.1, 3.1.2) and is compared part
-- by part (3.10 is newer than 3.9). Once a post is public its version never goes down, so the CLI's
-- `outdated` and `update` can trust it.
--
--   MD422 invalid version, or one lower than the live version

-- ---------------------------------------------------------------------------
-- 1. Format and order
-- ---------------------------------------------------------------------------

create function public.is_version(p_version text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_version ~ '^(0|[1-9][0-9]{0,5})(\.(0|[1-9][0-9]{0,5})){0,2}$';
$$;

-- The parts as numbers, so versions compare with array order: '{3,10}' > '{3,9}'. A missing part sorts first,
-- so 3.1 is older than 3.1.0; the staff write each version the same way every time.
create function public.version_parts(p_version text)
returns integer[]
language sql
immutable
set search_path = ''
as $$
  select string_to_array(p_version, '.')::integer[];
$$;

-- ---------------------------------------------------------------------------
-- 2. Columns
-- ---------------------------------------------------------------------------

-- The post's version becomes text ('1' stays '1').
alter table public.posted_prompts drop constraint posted_prompts_version_check;
alter table public.posted_prompts alter column version drop default;
alter table public.posted_prompts alter column version type text using version::text;
alter table public.posted_prompts alter column version set default '1';
alter table public.posted_prompts
  add constraint posted_prompts_version_check check (public.is_version(version));

-- The version shows on the listing now, so authors can't choose it: a new post starts at '1' and only the staff's
-- test publish changes it. Same policy as in 20261114000000_add_review_workflow.sql plus the version.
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
  );

-- The version the staff tested a revision as; null until its runs are published with a version.
alter table public.prompt_revisions
  add column version text check (version is null or public.is_version(version));

-- ---------------------------------------------------------------------------
-- 3. Approval: the live revision's version becomes the post's
-- ---------------------------------------------------------------------------

-- Runs when a revision goes live (decide_review sets live_revision_id; trigger posted_prompts_copy_live_models).
-- Same body as in 20261124000000_add_output_examples.sql plus the version: the revision's tested version, or the
-- post's current one when it has none. An update never lowers the version of a public post.
create or replace function public.copy_live_revision_models()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version text;
begin
  select r.tested_models, r.recommended_models, r.output_examples, r.version
  into new.tested_models, new.recommended_models, new.output_examples, v_version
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
-- 4. Publishing runs with their version
-- ---------------------------------------------------------------------------

-- Same as in 20261201000000_add_prompt_test_runs.sql plus p_version: the version the runs tested, stored on the
-- revision. When that revision is already live, the post's version changes with it. A public post's version
-- never goes down, so a version lower than the live one is refused before any run is written.
drop function public.record_test_runs(text, text, integer, jsonb);

create function public.record_test_runs(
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
  v_is_live := v_post.status = 'approved' and v_post.live_revision_id = v_revision_id;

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

revoke execute on function public.record_test_runs(text, text, integer, jsonb, text) from public, anon;
grant execute on function public.record_test_runs(text, text, integer, jsonb, text) to authenticated;
