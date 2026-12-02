-- The test runs of a prompt revision: what the staff measured when they ran the prompt with an agent and a model
-- (net context growth, total tokens processed, run time), recorded per run so the listing can show averages and
-- ranges. The staff test each version locally (mdstore-tests, see docs/testing-procedure.md) and publish the runs
-- with the `publish-prompt-test` script, which calls record_test_runs through POST /api/v1/staff/test-runs.
--
-- Runs belong to a revision, not to the post: a new file is a new prompt and needs its own runs. The script names
-- the revision by the SHA-256 of the file it tested, so runs never land on a file they weren't measured with.
-- The listing shows the runs of the live revision; nothing is copied on approval.
--
--   MD401 not signed in   MD403 not an admin   MD404 no such post or no revision matches   MD422 invalid run

-- ---------------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------------

create table public.prompt_test_runs (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posted_prompts (id) on delete cascade,
  revision_id uuid not null references public.prompt_revisions (id) on delete cascade,
  -- The test's own ID from mdstore-tests, e.g. v3.0_c_nextjs_opencode_big-pickle_r01. Re-publishing updates by it.
  test_id text not null check (char_length(test_id) between 1 and 120),
  scenario text not null check (char_length(scenario) between 1 and 120),
  framework text not null check (char_length(framework) between 1 and 40),
  agent text not null check (char_length(agent) between 1 and 40),
  agent_version text check (char_length(agent_version) between 1 and 40),
  -- The exact model ID the agent used (e.g. claude-sonnet-5-5, opencode/big-pickle) and its display name.
  model_id text not null check (char_length(model_id) between 1 and 80),
  model_name text check (char_length(model_name) between 1 and 80),
  -- The reasoning effort setting; null when the model has none.
  effort text check (char_length(effort) between 1 and 20),
  run_date date not null,
  net_context_growth integer not null check (net_context_growth >= 0),
  total_tokens bigint not null check (total_tokens >= 0),
  duration_minutes integer not null check (duration_minutes >= 0),
  -- The staff can leave a run out of the figures (a broken run) without deleting it.
  included boolean not null default true,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (revision_id, test_id)
);

create index prompt_test_runs_post_id_idx on public.prompt_test_runs (post_id);

alter table public.prompt_test_runs enable row level security;

-- The live revision's runs are public with the approved post; authors and admins see every revision's runs.
-- There are no write policies: runs are written by the functions below only.
create policy "Live runs are public, authors and admins see all"
  on public.prompt_test_runs for select
  to anon, authenticated
  using (
    public.is_admin()
    or public.is_post_author(post_id)
    or exists (
      select 1 from public.posted_prompts p
      where p.id = post_id and p.status = 'approved' and p.live_revision_id = revision_id
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Publishing runs
-- ---------------------------------------------------------------------------

-- An admin records the runs of one revision. The revision is the one numbered p_revision_number when given,
-- otherwise the newest revision whose file has the SHA-256 p_content_sha256 (lowercase hex of the UTF-8 bytes,
-- the same hash the API's `sha256` field gives). Each run is upserted by its test ID; an update keeps whether the
-- staff left the run out. Returns the revision's number, whether it is live, and how many runs were added or updated.
create function public.record_test_runs(
  p_slug text,
  p_content_sha256 text,
  p_revision_number integer,
  p_runs jsonb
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
  v_run jsonb;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_was_inserted boolean;
begin
  v_user := public.require_profile();
  if not public.is_admin() then
    raise exception 'Only admins publish test runs' using errcode = 'MD403';
  end if;

  select * into v_post from public.posted_prompts where slug = p_slug;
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

  return jsonb_build_object(
    'revision_number', v_revision_number,
    'is_live', v_post.status = 'approved' and v_post.live_revision_id = v_revision_id,
    'inserted', v_inserted,
    'updated', v_updated
  );
end;
$$;

-- An admin chooses which runs of a revision count in its figures: the runs listed are included, the others left out.
create function public.set_test_runs_included(p_revision_id uuid, p_included_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_profile();
  if not public.is_admin() then
    raise exception 'Only admins choose which test runs count' using errcode = 'MD403';
  end if;
  if not exists (select 1 from public.prompt_revisions where id = p_revision_id) then
    raise exception 'Revision not found' using errcode = 'MD404';
  end if;

  update public.prompt_test_runs
  set included = id = any (coalesce(p_included_ids, '{}')), updated_at = now()
  where revision_id = p_revision_id;
end;
$$;

revoke execute on function public.record_test_runs(text, text, integer, jsonb) from public, anon;
grant execute on function public.record_test_runs(text, text, integer, jsonb) to authenticated;
revoke execute on function public.set_test_runs_included(uuid, uuid[]) from public, anon;
grant execute on function public.set_test_runs_included(uuid, uuid[]) to authenticated;
