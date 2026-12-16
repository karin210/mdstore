-- Listings made of several Markdown files: the main file plus extra_files. Run with `npm run db:test` (needs the
-- local stack). Everything runs in one transaction that is rolled back at the end.
begin;
select plan(29);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'files-owner@test.dev', '{"username": "files-owner"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'files-admin@test.dev', '{"username": "files-admin"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000f2');

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
grant execute on function pg_temp.act_as(uuid) to authenticated;

-- Helpers read as the database owner, whatever role the test runs as.
create function pg_temp.post() returns public.posted_prompts language sql security definer as $$
  select * from public.posted_prompts where slug = 'files-post';
$$;
create function pg_temp.review_id() returns uuid language sql security definer as $$
  select id from public.prompt_reviews where post_id = (pg_temp.post()).id order by number desc limit 1;
$$;
create function pg_temp.revision(p_number integer) returns public.prompt_revisions language sql security definer as $$
  select * from public.prompt_revisions where post_id = (pg_temp.post()).id and number = p_number;
$$;
create function pg_temp.suggestion_id(p_body text) returns uuid language sql security definer as $$
  select id from public.review_comments where body = p_body and suggestion is not null;
$$;
grant execute on function pg_temp.post(), pg_temp.review_id(), pg_temp.revision(integer), pg_temp.suggestion_id(text)
  to authenticated;

-- A new post with a valid list of extra files and an invalid one.
create function pg_temp.insert_post(p_slug text, p_kind text, p_extra_files jsonb) returns void language sql as $$
  insert into public.posted_prompts (
    slug, kind, author_id, author_handle, file_name, title, tagline, summary, category,
    meant_for, highlights, usage_steps, works_with, content, preview_line_count, extra_files
  ) values (
    p_slug, p_kind, '00000000-0000-0000-0000-0000000000f1', '@files-owner', 'main.md', 'Test skill',
    'A tagline long enough', 'A summary that is long enough.', 'frontend', '{Web apps}', '{One highlight}',
    '{Drop it in}', '{}', E'main 1\nmain 2\n', 5, p_extra_files
  );
$$;
grant execute on function pg_temp.insert_post(text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- The rules for extra files
-- ---------------------------------------------------------------------------

select ok(public.are_extra_files('[]', 'main.md', 10), 'no extra files is valid');
select ok(
  public.are_extra_files('[{"path": "references/FORMS.md", "content": "x"}, {"path": "notes.md", "content": "y"}]', 'main.md', 10),
  'paths in folders, in any case, are valid'
);
select ok(
  not public.are_extra_files('[{"path": "../secrets.md", "content": "x"}]', 'main.md', 10),
  'a path can''t climb out of the folder'
);
select ok(
  not public.are_extra_files('[{"path": "/etc/x.md", "content": "x"}]', 'main.md', 10),
  'a path can''t be absolute'
);
select ok(
  not public.are_extra_files('[{"path": "script.sh", "content": "x"}]', 'main.md', 10),
  'only Markdown files'
);
select ok(
  not public.are_extra_files('[{"path": "a.md", "content": "x"}, {"path": "A.md", "content": "y"}]', 'main.md', 10),
  'paths are unique, ignoring case'
);
select ok(
  not public.are_extra_files('[{"path": "skill.md", "content": "x"}]', 'SKILL.md', 10),
  'no extra file takes the main file''s name'
);
select ok(not public.are_extra_files('[{"path": "a.md", "content": "  \n"}]', 'main.md', 10), 'no blank file');
select ok(
  not public.are_extra_files(
    (select jsonb_agg(jsonb_build_object('path', 'f' || n || '.md', 'content', 'x')) from generate_series(1, 21) n),
    'main.md', 10
  ),
  'at most 20 extra files'
);
select ok(
  not public.are_extra_files('[{"path": "a.md", "content": "x"}]', 'main.md', 1048576),
  'at most 1048576 characters in all'
);

-- ---------------------------------------------------------------------------
-- Posting and pushing
-- ---------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
select throws_ok(
  $$ select pg_temp.insert_post('files-bad', 'skill', '[{"path": "SKILL.md", "content": "x"}]') $$,
  '23514', null, 'a skill''s extra file can''t be called SKILL.md'
);
select lives_ok(
  $$ select pg_temp.insert_post('files-post', 'skill', '[{"path": "references/forms.md", "content": "forms 1\nforms 2\nforms 3\n"}]') $$,
  'an author posts a skill with an extra file'
);

reset role;
select is(
  (pg_temp.revision(1)).extra_files,
  '[{"path": "references/forms.md", "content": "forms 1\nforms 2\nforms 3\n"}]'::jsonb,
  'revision 1 keeps the extra files'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
select throws_ok(
  $$ select public.push_revision(
       (pg_temp.post()).id, 'skill', 'main.md', 'Test skill', 'A tagline long enough', 'A summary that is long enough.',
       'frontend', '{Web apps}', '{One highlight}', '{Drop it in}', '{}', E'main 1\nmain 2\n', 5, null, '{}', '{}', '[]',
       '[{"path": "../out.md", "content": "x"}]'
     ) $$,
  'MD422', null, 'a revision with an invalid file list is refused'
);
select is(
  public.push_revision(
    (pg_temp.post()).id, 'skill', 'main.md', 'Test skill', 'A tagline long enough', 'A summary that is long enough.',
    'frontend', '{Web apps}', '{One highlight}', '{Drop it in}', '{}', E'main 1\nmain 2\n', 5, null, '{}', '{}', '[]',
    '[{"path": "references/forms.md", "content": "forms 1\nforms 2\nforms 3\n"}, {"path": "references/tables.md", "content": "tables 1\n"}]'
  ),
  2,
  'an author pushes a revision that adds a file'
);
reset role;
select is(jsonb_array_length((pg_temp.post()).extra_files), 2, 'a pending post shows the latest revision''s files');

-- ---------------------------------------------------------------------------
-- Line comments and suggestions on an extra file
-- ---------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select throws_ok(
  $$ select public.add_review_comment(pg_temp.review_id(), 'Nope', (pg_temp.revision(2)).id, 1, 'new', null, null, 'missing.md') $$,
  'MD422', null, 'a comment on a file the revision doesn''t have is refused'
);
select throws_ok(
  $$ select public.add_review_comment(pg_temp.review_id(), 'Far', (pg_temp.revision(2)).id, 4, 'new', null, null, 'references/forms.md') $$,
  'MD422', null, 'lines are counted in the named file'
);
select lives_ok(
  $$ select public.add_review_comment(pg_temp.review_id(), 'S1', (pg_temp.revision(2)).id, 2, 'new', '{"forms two"}', null, 'references/forms.md') $$,
  'an admin suggests a change to a line of an extra file'
);
select lives_ok(
  $$ select public.add_review_comment(pg_temp.review_id(), 'S2', (pg_temp.revision(2)).id, 2, 'new', '{"main two"}') $$,
  'and to the same line number of the main file'
);
select is(
  (select file_path from public.review_comments where body = 'S1'),
  'references/forms.md',
  'the comment names its file'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
select is(
  public.apply_suggestions(
    pg_temp.review_id(),
    jsonb_build_array(jsonb_build_object('id', pg_temp.suggestion_id('S1')), jsonb_build_object('id', pg_temp.suggestion_id('S2')))
  ),
  3,
  'the author accepts both at once: they don''t overlap, being in different files'
);
reset role;
select is((pg_temp.revision(3)).content, E'main 1\nmain two\n', 'the main file got its change');
select is(
  (pg_temp.revision(3)).extra_files,
  '[{"path": "references/forms.md", "content": "forms 1\nforms two\nforms 3\n"}, {"path": "references/tables.md", "content": "tables 1\n"}]'::jsonb,
  'the extra file got its change, and the other one stayed as it was'
);

-- ---------------------------------------------------------------------------
-- Translations, approval and test runs
-- ---------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select throws_ok(
  $$ select public.save_file_translation((pg_temp.revision(3)).id, 'es', 'x', 'missing.md') $$,
  'MD422', null, 'a translation of a file the revision doesn''t have is refused'
);
select lives_ok(
  $$ select public.save_file_translation((pg_temp.revision(3)).id, 'es', 'tablas 1', 'references/tables.md') $$,
  'an admin translates an extra file'
);
select lives_ok($$ select public.decide_review(pg_temp.review_id(), 'approved') $$, 'an admin approves');
reset role;
select is(
  ((pg_temp.post()).extra_files, (pg_temp.post()).extra_file_translations),
  ((pg_temp.revision(3)).extra_files, '{"es": {"references/tables.md": "tablas 1"}}'::jsonb),
  'approval puts the live revision''s files and their translations on the post'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select is(
  public.record_test_runs(
    'files-post',
    public.listing_sha256((pg_temp.revision(3)).content, (pg_temp.revision(3)).extra_files),
    null,
    '[{"test_id": "t1", "scenario": "a", "framework": "nextjs", "agent": "claude-code", "agent_version": "1", "model_id": "m", "model_name": "M", "effort": "high", "run_date": "2026-12-11", "net_context_growth": 1, "total_tokens": 2, "duration_minutes": 3}]'
  ) ->> 'revision_number',
  '3',
  'test runs match a multi-file revision by the hash of all its files'
);

select * from finish();
rollback;
