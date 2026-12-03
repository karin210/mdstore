-- Listing translations: authors can't send one, only admins save one, and the live revision's reaches the post.
-- Run with `npm run db:test` (needs the local stack). Everything runs in one transaction that is rolled back.
begin;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'translations-owner@test.dev', '{"username": "translationsowner"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'translations-admin@test.dev', '{"username": "translationsadmin"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000f2');

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
grant execute on function pg_temp.act_as(uuid) to authenticated;

create function pg_temp.insert_post(p_slug text, p_translations jsonb) returns void
language sql as $$
  insert into public.posted_prompts (
    slug, author_id, author_handle, file_name, title, tagline, summary, category, meant_for, highlights,
    usage_steps, works_with, content, preview_line_count, translations
  ) values (
    p_slug, '00000000-0000-0000-0000-0000000000f1', '@translationsowner', 'test.md', 'Alineador',
    'Un eslogan bastante largo', 'Un resumen lo bastante largo.', 'code-conventions', '{Sitios web}', '{Uno}',
    '{Úsalo}', '{Cursor}', E'line 1\nline 2\n', 5, p_translations
  );
$$;
grant execute on function pg_temp.insert_post(text, jsonb) to authenticated;

create function pg_temp.first_revision(p_slug text) returns uuid language sql as $$
  select r.id from public.prompt_revisions r join public.posted_prompts p on p.id = r.post_id
  where p.slug = p_slug and r.number = 1;
$$;
grant execute on function pg_temp.first_revision(text) to authenticated;

-- 1. Authors
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
select throws_ok(
  $$ select pg_temp.insert_post('sneaky', '{"source_locale": "es", "locales": {}}') $$,
  '42501', null, 'an author cannot send a translation with a new post'
);
select lives_ok($$ select pg_temp.insert_post('translated-post', '{}') $$, 'an author posts without one');
select throws_ok(
  $$ select public.save_listing_translations(pg_temp.first_revision('translated-post'), '{"source_locale": "es"}') $$,
  'MD403', null, 'an author cannot save a translation'
);
reset role;

-- 2. Admins, before and after approval
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select throws_ok(
  $$ select public.save_listing_translations(pg_temp.first_revision('translated-post'), '[]') $$,
  'MD422', null, 'a translation must be a JSON object'
);
select is(
  public.save_listing_translations(pg_temp.first_revision('translated-post'), '{"source_locale": "es", "locales": {"en": {"title": "Aligner"}}}'),
  false,
  'saving on a revision that is not live reports it'
);
reset role;
select is(
  (select translations from public.posted_prompts where slug = 'translated-post'),
  '{}'::jsonb,
  'a pending post keeps no translation'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select public.decide_review(
  (select id from public.prompt_reviews where post_id = (select id from public.posted_prompts where slug = 'translated-post')),
  'approved'
);
reset role;
select is(
  (select translations -> 'locales' -> 'en' ->> 'title' from public.posted_prompts where slug = 'translated-post'),
  'Aligner',
  'approval copies the live revision''s translation onto the post'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select is(
  public.save_listing_translations(pg_temp.first_revision('translated-post'), '{"source_locale": "es", "locales": {"en": {"title": "Visual aligner"}}}'),
  true,
  'saving on the live revision reports it'
);
reset role;
select is(
  (select translations -> 'locales' -> 'en' ->> 'title' from public.posted_prompts where slug = 'translated-post'),
  'Visual aligner',
  'and updates the post at once'
);

select * from finish();
rollback;
