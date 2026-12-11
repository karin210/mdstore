-- Test runs: an admin publishes them to the revision whose file matches, and the listing shows the live revision's.
-- Run with `npm run db:test` (needs the local stack). Everything runs in one transaction that is rolled back.
begin;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'runs-owner@test.dev', '{"username": "runsowner"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'runs-admin@test.dev', '{"username": "runsadmin"}'),
  ('00000000-0000-0000-0000-0000000000e3', 'runs-other@test.dev', '{"username": "runsother"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000e2');

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
grant execute on function pg_temp.act_as(uuid) to authenticated;

create function pg_temp.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  execute 'set local role anon';
end;
$$;

create function pg_temp.run(p_test_id text, p_tokens bigint) returns jsonb language sql as $$
  select jsonb_build_object(
    'test_id', p_test_id, 'scenario', 'C: built project with an existing design', 'framework', 'nextjs',
    'agent', 'opencode', 'agent_version', '2.3.0', 'model_id', 'opencode/big-pickle', 'model_name', 'Big Pickle',
    'effort', null, 'run_date', '2026-12-01', 'net_context_growth', 65385, 'total_tokens', p_tokens,
    'duration_minutes', 41
  );
$$;
grant execute on function pg_temp.run(text, bigint) to authenticated;

create function pg_temp.sha(p_text text) returns text language sql as $$
  select encode(extensions.digest(p_text, 'sha256'), 'hex');
$$;
grant execute on function pg_temp.sha(text) to authenticated;

-- The test post's id, read past row-level security, so the visibility checks count only its runs (the local
-- database may hold real posts with public runs).
create function pg_temp.post_id() returns uuid language sql security definer as $$
  select id from public.posted_prompts where slug = 'runs-post';
$$;
grant execute on function pg_temp.post_id() to anon, authenticated;

-- A pending post with two revisions: the first file, then a changed one.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');
insert into public.posted_prompts (
  slug, author_id, author_handle, file_name, title, tagline, summary, category, meant_for, highlights,
  usage_steps, works_with, content, preview_line_count
) values (
  'runs-post', '00000000-0000-0000-0000-0000000000e1', '@runsowner', 'test.md', 'Test prompt',
  'A tagline long enough', 'A summary that is long enough.', 'code-conventions', '{Web apps}', '{One highlight}',
  '{Drop it in}', '{}', E'version one\n', 5
);
select public.push_revision(
  (select id from public.posted_prompts where slug = 'runs-post'), 'prompt', 'test.md', 'Test prompt',
  'A tagline long enough', 'A summary that is long enough.', 'code-conventions', '{Web apps}', '{One highlight}',
  '{Drop it in}', '{}', E'version two\n', 5
);
reset role;

-- Only admins publish.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e3');
select throws_ok(
  $$ select public.record_test_runs('runs-post', pg_temp.sha(E'version one\n'), null,
       jsonb_build_array(pg_temp.run('t1', 100))) $$,
  'MD403', null, 'a non-admin can''t publish runs'
);
reset role;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select is(
  public.record_test_runs('runs-post', pg_temp.sha(E'version one\n'), null, jsonb_build_array(pg_temp.run('t1', 100))),
  '{"revision_number": 1, "version": null, "is_live": false, "inserted": 1, "updated": 0}'::jsonb,
  'the hash picks the revision with that file'
);
select throws_ok(
  $$ select public.record_test_runs('runs-post', pg_temp.sha('another file'), null,
       jsonb_build_array(pg_temp.run('t1', 100))) $$,
  'MD404', null, 'a file no revision has is refused'
);
select is(
  public.record_test_runs('runs-post', null, 2, jsonb_build_array(pg_temp.run('t2', 200))) ->> 'revision_number',
  '2',
  'a revision number overrides the hash'
);
select throws_ok(
  $$ select public.record_test_runs('runs-post', null, 2, jsonb_build_array(pg_temp.run('t3', -1))) $$,
  'MD422', null, 'an invalid run is refused'
);
select throws_ok(
  $$ select public.record_test_runs('no-such-post', null, 1, jsonb_build_array(pg_temp.run('t1', 1))) $$,
  'MD404', null, 'an unknown post is refused'
);

-- Re-publishing updates by test ID and keeps a run the staff left out.
select public.set_test_runs_included(
  (select r.id from public.prompt_revisions r join public.posted_prompts p on p.id = r.post_id
   where p.slug = 'runs-post' and r.number = 1),
  '{}'
);
select is(
  public.record_test_runs('runs-post', null, 1, jsonb_build_array(pg_temp.run('t1', 150))),
  '{"revision_number": 1, "version": null, "is_live": false, "inserted": 0, "updated": 1}'::jsonb,
  're-publishing a test ID updates it'
);
select is(
  (select total_tokens || ' ' || included from public.prompt_test_runs where test_id = 't1'),
  '150 false',
  'the update keeps the run left out'
);
reset role;

-- Visibility: nothing is public before approval.
select pg_temp.act_as_anon();
select is(
  (select count(*)::integer from public.prompt_test_runs where post_id = pg_temp.post_id()),
  0,
  'visitors see no runs of a pending post'
);
reset role;

-- Approval makes revision 2 live, and its runs public.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select public.decide_review(
  (select id from public.prompt_reviews where post_id = (select id from public.posted_prompts where slug = 'runs-post')),
  'approved'
);
select is(
  public.record_test_runs('runs-post', null, 2, jsonb_build_array(pg_temp.run('t2', 200))) ->> 'is_live',
  'true',
  'runs of the live revision say so'
);
reset role;

select pg_temp.act_as_anon();
select is(
  (select string_agg(test_id, ',') from public.prompt_test_runs where post_id = pg_temp.post_id()),
  't2',
  'visitors see the live revision''s runs only'
);
reset role;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e3');
select is(
  (select count(*)::integer from public.prompt_test_runs where post_id = pg_temp.post_id()),
  1,
  'other users see the live runs only'
);
reset role;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');
select is(
  (select count(*)::integer from public.prompt_test_runs where post_id = pg_temp.post_id()),
  2,
  'authors see every revision''s runs'
);
reset role;

select * from finish();
rollback;
