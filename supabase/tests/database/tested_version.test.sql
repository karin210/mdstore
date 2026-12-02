-- Tested versions: publishing runs with a version labels the revision, approval makes it the post's version, and a
-- public post's version never goes down. Run with `npm run db:test` (needs the local stack). Rolled back at the end.
begin;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'version-owner@test.dev', '{"username": "versionowner"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'version-admin@test.dev', '{"username": "versionadmin"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000f2');

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
grant execute on function pg_temp.act_as(uuid) to authenticated;

create function pg_temp.run(p_test_id text) returns jsonb language sql as $$
  select jsonb_build_object(
    'test_id', p_test_id, 'scenario', 'B: new project', 'framework', 'nuxt', 'agent', 'claude-code',
    'agent_version', '2.1.0', 'model_id', 'claude-sonnet-5-5', 'model_name', 'Sonnet 5.5', 'effort', 'high',
    'run_date', '2026-12-02', 'net_context_growth', 1000, 'total_tokens', 50000, 'duration_minutes', 12
  );
$$;
grant execute on function pg_temp.run(text) to authenticated;

create function pg_temp.post_version() returns text language sql as $$
  select version from public.posted_prompts where slug = 'version-post';
$$;
grant execute on function pg_temp.post_version() to authenticated;

create function pg_temp.review_id() returns uuid language sql as $$
  select id from public.prompt_reviews
  where post_id = (select id from public.posted_prompts where slug = 'version-post')
    and status in ('open', 'changes_requested');
$$;
grant execute on function pg_temp.review_id() to authenticated;

-- The format.
select ok(public.is_version('3.1') and public.is_version('1') and public.is_version('10.0.2'), 'dotted versions are valid');
select ok(
  not (public.is_version('v3.1') or public.is_version('3.01') or public.is_version('1.2.3.4') or public.is_version('')),
  'a v prefix, leading zeros, four parts or nothing are not'
);
select ok(public.version_parts('3.10') > public.version_parts('3.9'), 'versions compare part by part');

-- Authors can't choose the version of a new post.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
select throws_ok(
  $$ insert into public.posted_prompts (
       slug, author_id, author_handle, file_name, title, tagline, summary, category, meant_for, highlights,
       usage_steps, works_with, content, preview_line_count, version
     ) values (
       'version-cheat', '00000000-0000-0000-0000-0000000000f1', '@versionowner', 'test.md', 'Test prompt',
       'A tagline long enough', 'A summary that is long enough.', 'code-conventions', '{Web apps}',
       '{One highlight}', '{Drop it in}', '{}', E'cheat\n', 5, '9.9'
     ) $$,
  '42501', null, 'an author can''t post with a version of their choice'
);
insert into public.posted_prompts (
  slug, author_id, author_handle, file_name, title, tagline, summary, category, meant_for, highlights,
  usage_steps, works_with, content, preview_line_count
) values (
  'version-post', '00000000-0000-0000-0000-0000000000f1', '@versionowner', 'test.md', 'Test prompt',
  'A tagline long enough', 'A summary that is long enough.', 'code-conventions', '{Web apps}', '{One highlight}',
  '{Drop it in}', '{}', E'file one\n', 5
);
reset role;

select is(pg_temp.post_version(), '1', 'a new post starts at 1');

-- Publishing with a version labels the revision; the post keeps its version until approval.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select throws_ok(
  $$ select public.record_test_runs('version-post', null, 1, jsonb_build_array(pg_temp.run('t1')), 'v3.1') $$,
  'MD422', null, 'an invalid version is refused'
);
select is(
  public.record_test_runs('version-post', null, 1, jsonb_build_array(pg_temp.run('t1')), '3.1') ->> 'version',
  '3.1',
  'the runs label their revision with the version'
);
select is(pg_temp.post_version(), '1', 'a pending revision''s version isn''t published yet');

select public.decide_review(pg_temp.review_id(), 'approved');
select is(pg_temp.post_version(), '3.1', 'approval publishes the tested version');
reset role;

-- An update: its tested version can't go below the live one, and goes live with it.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
select public.push_revision(
  (select id from public.posted_prompts where slug = 'version-post'), 'prompt', 'test.md', 'Test prompt',
  'A tagline long enough', 'A summary that is long enough.', 'code-conventions', '{Web apps}', '{One highlight}',
  '{Drop it in}', '{}', E'file two\n', 5
);
reset role;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select throws_ok(
  $$ select public.record_test_runs('version-post', null, 2, jsonb_build_array(pg_temp.run('t2')), '3.0') $$,
  'MD422', null, 'a version lower than the live one is refused'
);
select is(
  (select count(*)::integer from public.prompt_test_runs where test_id = 't2'),
  0,
  'the refused runs aren''t written'
);
select public.record_test_runs('version-post', null, 2, jsonb_build_array(pg_temp.run('t2')), '3.2');
select is(pg_temp.post_version(), '3.1', 'the live version stays while the update is reviewed');
select public.decide_review(pg_temp.review_id(), 'approved');
select is(pg_temp.post_version(), '3.2', 'approving the update publishes its version');

-- Re-labelling the live revision changes the post's version with it.
select public.record_test_runs('version-post', null, 2, jsonb_build_array(pg_temp.run('t2')), '3.2.1');
select is(pg_temp.post_version(), '3.2.1', 'publishing to the live revision updates the post''s version');
reset role;

select * from finish();
rollback;
