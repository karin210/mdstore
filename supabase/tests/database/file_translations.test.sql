-- File translations: authors can't send or save one, admins add and remove them, and the live revision's reaches
-- the post. Run with `npm run db:test` (needs the local stack). Everything runs in one transaction that is rolled back.
begin;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'file-translations-owner@test.dev', '{"username": "filetranslowner"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'file-translations-admin@test.dev', '{"username": "filetransladmin"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000e2');

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
grant execute on function pg_temp.act_as(uuid) to authenticated;

create function pg_temp.insert_post(p_slug text, p_file_translations jsonb) returns void
language sql as $$
  insert into public.posted_prompts (
    slug, author_id, author_handle, file_name, title, tagline, summary, category, meant_for, highlights,
    usage_steps, works_with, content, preview_line_count, file_translations
  ) values (
    p_slug, '00000000-0000-0000-0000-0000000000e1', '@filetranslowner', 'test.md', 'Aligner',
    'A tagline that is long enough', 'A summary that is long enough.', 'code-conventions', '{React}', '{One}',
    '{Use it}', '{Cursor}', E'# Aligner\nline 2\n', 5, p_file_translations
  );
$$;
grant execute on function pg_temp.insert_post(text, jsonb) to authenticated;

create function pg_temp.first_revision(p_slug text) returns uuid language sql as $$
  select r.id from public.prompt_revisions r join public.posted_prompts p on p.id = r.post_id
  where p.slug = p_slug and r.number = 1;
$$;
grant execute on function pg_temp.first_revision(text) to authenticated;

-- 1. Authors
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');
select throws_ok(
  $$ select pg_temp.insert_post('sneaky-file', '{"es": "# Alineador"}') $$,
  '42501', null, 'an author cannot send a file translation with a new post'
);
select lives_ok($$ select pg_temp.insert_post('file-post', '{}') $$, 'an author posts without one');
select throws_ok(
  $$ select public.save_file_translation(pg_temp.first_revision('file-post'), 'es', '# Alineador') $$,
  'MD403', null, 'an author cannot save a file translation'
);
reset role;

-- 2. Admins, before and after approval
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select throws_ok(
  $$ select public.save_file_translation(pg_temp.first_revision('file-post'), 'spanish', '# Alineador') $$,
  'MD422', null, 'the language must be a two-letter code'
);
select is(
  public.save_file_translation(pg_temp.first_revision('file-post'), 'es', E'# Alineador\nlínea 2\n'),
  false,
  'saving on a revision that is not live reports it'
);
select public.decide_review(
  (select id from public.prompt_reviews where post_id = (select id from public.posted_prompts where slug = 'file-post')),
  'approved'
);
reset role;
select is(
  (select file_translations ->> 'es' from public.posted_prompts where slug = 'file-post'),
  E'# Alineador\nlínea 2\n',
  'approval copies the live revision''s file translation onto the post'
);
select is(
  (select content from public.posted_prompts where slug = 'file-post'),
  E'# Aligner\nline 2\n',
  'the original file is unchanged'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select is(
  public.save_file_translation(pg_temp.first_revision('file-post'), 'es', '# Alineador visual'),
  true,
  'saving on the live revision reports it'
);
reset role;
select is(
  (select file_translations ->> 'es' from public.posted_prompts where slug = 'file-post'),
  '# Alineador visual',
  'and updates the post at once'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select public.save_file_translation(pg_temp.first_revision('file-post'), 'es', '  ');
reset role;
select is(
  (select file_translations from public.posted_prompts where slug = 'file-post'),
  '{}'::jsonb,
  'a blank file removes the translation'
);

select * from finish();
rollback;
