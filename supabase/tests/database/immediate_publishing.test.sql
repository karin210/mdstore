-- Publishing a post at once (status 'published') and sending it for review later. Run with `npm run db:test`
-- (needs the local stack). Everything runs in one transaction that is rolled back at the end.
begin;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'pub-author@test.dev', '{"username": "pub-author"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'pub-reader@test.dev', '{"username": "pub-reader"}'),
  ('00000000-0000-0000-0000-0000000000e3', 'pub-admin@test.dev', '{"username": "pub-admin"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000e3');

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
grant execute on function pg_temp.act_as(uuid) to authenticated;

-- Reads past row-level security, so the checks see the real state.
create function pg_temp.post() returns public.posted_prompts language sql security definer as $$
  select * from public.posted_prompts where slug = 'pub-post';
$$;
grant execute on function pg_temp.post() to authenticated;

create function pg_temp.review(p_number integer) returns public.prompt_reviews language sql security definer as $$
  select * from public.prompt_reviews where post_id = (pg_temp.post()).id and number = p_number;
$$;
grant execute on function pg_temp.review(integer) to authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');

-- Authors still can't approve themselves.
select throws_ok(
  $$ insert into public.posted_prompts (
       slug, status, author_id, author_handle, file_name, title, tagline, summary, category,
       meant_for, highlights, usage_steps, works_with, content, preview_line_count
     ) values (
       'pub-approved', 'approved', '00000000-0000-0000-0000-0000000000e1', '@pub-author', 'test.md', 'Test prompt',
       'A tagline long enough', 'A summary that is long enough.', 'frontend', '{Web apps}', '{One highlight}',
       '{Drop it in}', '{}', E'line 1\n', 5
     ) $$,
  '42501', null, 'an author can''t insert an approved post'
);

select lives_ok(
  $$ insert into public.posted_prompts (
       slug, status, author_id, author_handle, file_name, title, tagline, summary, category,
       meant_for, highlights, usage_steps, works_with, content, preview_line_count
     ) values (
       'pub-post', 'published', '00000000-0000-0000-0000-0000000000e1', '@pub-author', 'test.md', 'Test prompt',
       'A tagline long enough', 'A summary that is long enough.', 'frontend', '{Web apps}', '{One highlight}',
       '{Drop it in}', '{}', E'line 1\n', 5
     ) $$,
  'an author publishes a post at once'
);

reset role;
select is((pg_temp.review(1)).status, 'published', 'review 1 is born closed as published');
select isnt((pg_temp.review(1)).closed_at, null, 'review 1 has a closing date');
select is(
  (pg_temp.post()).live_revision_id,
  (select id from public.prompt_revisions where post_id = (pg_temp.post()).id and number = 1),
  'revision 1 is live at once'
);

-- Visible to everyone, and absent from the admins' queue.
set local role anon;
select is((select count(*)::integer from public.posted_prompts where slug = 'pub-post'), 1, 'anyone can read it');
select is(
  (select count(*)::integer from public.popular_prompts(50) where slug = 'pub-post'), 1, 'it is in the popular list'
);
reset role;
select is(
  (select count(*)::integer from public.prompt_reviews
   where post_id = (pg_temp.post()).id and status in ('open', 'changes_requested')),
  0,
  'nothing waits for review'
);

-- Readers can rate it.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select lives_ok($$ select public.rate_prompt('pub-post', 4::smallint) $$, 'a reader rates a published post');

-- Sent for review later: a pushed version opens review 2 against the live revision; the post stays live.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');
select is(
  public.push_revision(
    (pg_temp.post()).id, 'prompt', 'test.md', 'Test prompt', 'A tagline long enough', 'A summary that is long enough.',
    'frontend', '{Web apps}', '{One highlight}', '{Drop it in}', '{}', E'line 1\n', 5, 'Please review', '{}', '{}', '[]'
  ),
  2,
  'the author sends it for review by pushing revision 2'
);
reset role;
select is((pg_temp.review(2)).status, 'open', 'review 2 is open');
select is((pg_temp.post()).status, 'published', 'the post stays live without review meanwhile');

-- Approving it makes it a reviewed post.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e3');
select lives_ok($$ select public.decide_review((pg_temp.review(2)).id, 'approved') $$, 'an admin approves it');
reset role;
select is((pg_temp.post()).status, 'approved', 'the post is now approved (reviewed)');

select * from finish();
rollback;
