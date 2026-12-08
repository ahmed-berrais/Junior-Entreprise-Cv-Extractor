-- Own build (02-11): door check-in, its access rules, and extraction tracing.
-- Functions are called as service_role, the way the app calls them; reads are tried as each role.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

delete from public.attendance; delete from public.extraction_jobs; delete from public.profile_drafts;
delete from public.profiles; delete from public.companies; delete from auth.users;

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'amira@test.local', '{"role":"candidate"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'youssef@test.local', '{"role":"candidate"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'no-profile@test.local', '{"role":"candidate"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'company@test.local', '{"role":"company"}'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.local', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000e1', 'door@test.local', '{"role":"receptionist"}');
insert into public.companies (user_id, name) values ('00000000-0000-0000-0000-0000000000c1', 'Acme');
insert into public.profiles (user_id, public_id, status, data, approved_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'pub-amira', 'approved', '{"basics":{"name":"Amira Ben Salah"}}', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'pub-youssef', 'draft', '{}', null);
insert into public.profile_drafts (user_id, data) values
  ('00000000-0000-0000-0000-0000000000a2', '{"basics":{"name":"Youssef Trabelsi"}}');

-- ── check_in ─────────────────────────────────────────────────────────────
set local role service_role;
select is((select status from public.check_in('pub-amira', '00000000-0000-0000-0000-0000000000e1')),
          'checked_in', 'first scan checks the person in');
select is((select name from public.check_in('pub-amira', '00000000-0000-0000-0000-0000000000e1')),
          'Amira Ben Salah', 'the answer names the person, so the receptionist can say hello');
select is((select status from public.check_in('pub-amira', '00000000-0000-0000-0000-0000000000ad')),
          'already', 'a second scan says "already in"');
select is((select checked_in_by from public.attendance where user_id = '00000000-0000-0000-0000-0000000000a1'),
          '00000000-0000-0000-0000-0000000000e1'::uuid, '... and keeps the first scan, not the second');
select is((select count(*)::int from public.attendance), 1, '... with still one row');
select is((select name from public.check_in('pub-youssef', '00000000-0000-0000-0000-0000000000e1')),
          'Youssef Trabelsi', 'a profile not approved yet checks in too, named from the draft');
select is((select status from public.check_in('no-such-code', '00000000-0000-0000-0000-0000000000e1')),
          'unknown', 'a code nobody has is "unknown"');
select is((select count(*)::int from public.attendance), 2, 'two people in');
-- Inside one transaction now() never moves: give Amira's scan its real place, 5 minutes earlier.
reset role;
update public.attendance set checked_in_at = now() - interval '5 minutes'
 where user_id = '00000000-0000-0000-0000-0000000000a1';
set local role service_role;

-- ── the attendance list ──────────────────────────────────────────────────
select is((select count(*)::int from public.admin_attendance()), 2, 'the admin list has both');
select is((select checked_in_by from public.admin_attendance() where email = 'amira@test.local'),
          'door@test.local', 'the list says who scanned');
select is((select email from public.admin_attendance() limit 1), 'youssef@test.local', 'newest first');
reset role;

-- ── who may read attendance (RLS) ────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1","app_metadata":{"role":"receptionist"}}', true);
select is((select count(*)::int from public.attendance), 2, 'a receptionist sees the whole list');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","app_metadata":{"role":"admin"}}', true);
select is((select count(*)::int from public.attendance), 2, 'the admin sees the whole list');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","app_metadata":{"role":"candidate"}}', true);
select is((select count(*)::int from public.attendance), 1, 'a candidate sees only their own check-in');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","app_metadata":{"role":"candidate"}}', true);
select is((select count(*)::int from public.attendance), 0, 'a candidate who is not in sees nothing');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","app_metadata":{"role":"company"}}', true);
select is((select count(*)::int from public.attendance), 0, 'a company sees nobody''s check-in');
select throws_ok($$insert into public.attendance (user_id) values ('00000000-0000-0000-0000-0000000000a3')$$,
                 '42501', null, 'nobody checks in from the browser');
select throws_ok($$select * from public.check_in('pub-amira', '00000000-0000-0000-0000-0000000000c1')$$,
                 '42501', null, 'a logged-in user cannot call check_in');
select throws_ok('select * from public.admin_attendance()', '42501', null, 'nor read the admin list');
select throws_ok('select * from public.admin_jobs()', '42501', null, 'nor the extraction tracing');
reset role;
set local role anon;
select throws_ok('select count(*) from public.attendance', '42501', null, 'logged-out visitors read nothing');
reset role;

-- ── extraction tracing ───────────────────────────────────────────────────
insert into public.extraction_jobs (user_id, kind, status, error_message, created_at, started_at, finished_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'extract', 'done',   null,                   now() - interval '3 min', now() - interval '3 min', now() - interval '3 min' + interval '12 seconds'),
  ('00000000-0000-0000-0000-0000000000a2', 'extract', 'failed', 'Gemini quota reached', now() - interval '2 min', now() - interval '2 min', now() - interval '2 min'),
  ('00000000-0000-0000-0000-0000000000a3', 'extract', 'queued', null,                   now() - interval '1 min', null, null);
set local role service_role;
select is((select count(*)::int from public.admin_jobs()), 3, 'every job, whatever its status');
select results_eq($$ select status from public.admin_jobs() $$, array['queued', 'failed', 'done'], 'newest first');
select is((select error_message from public.admin_jobs('failed')), 'Gemini quota reached', 'failures can be listed alone, with the error');
select is((select seconds from public.admin_jobs('done')), 12.0::numeric, 'a finished job says how long it took');
select is((select who from public.admin_jobs('queued')), 'no-profile@test.local', 'no name yet: the email says who');
reset role;

select * from finish();
rollback;
