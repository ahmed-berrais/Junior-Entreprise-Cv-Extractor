-- Own build (Ahmed, 02-11): door check-in at the fair, the reception role, and extraction
-- tracing for the admin. Tests: supabase/tests/10_reception_and_tracing.test.sql.

-- ── Door check-in ────────────────────────────────────────────────────────
-- One row per person who came in. A receptionist at the entrance scans the person's QR code
-- (/p/<public_id>, the same code companies scan) and check_in() writes the row. Scanning the
-- same person twice never adds a second row: it answers "already in since 09:12".
create table public.attendance (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  checked_in_at  timestamptz not null default now(),
  -- The receptionist who scanned. Deliberately NOT a foreign key: every key to auth.users must
  -- cascade (supabase/tests/08), and deleting a receptionist's account must not erase the
  -- check-ins they scanned. admin_attendance() shows null once that account is gone.
  checked_in_by  uuid
);

-- Layer 1: nobody writes from the browser; logged-in users may read (layer 2 decides which rows).
alter table public.attendance enable row level security;
revoke all on public.attendance from anon, authenticated;
grant select on public.attendance to authenticated;

-- Layer 2: the admin and the receptionists see the whole list; a person sees only their own row
-- (so the student's page can say "you're checked in").
create policy "admin and reception read every check-in" on public.attendance
  for select to authenticated using (public.jwt_role() in ('admin', 'receptionist'));
create policy "people read their own check-in" on public.attendance
  for select to authenticated using (user_id = auth.uid());

-- Checks a person in from the code on their QR (the public_id). Called by the server only, after
-- it has checked that the caller is a receptionist or the admin (app/api/reception/check-in).
--   status 'checked_in' : first scan, the row was written now
--   status 'already'    : they were already in, checked_in_at is the first time
--   status 'unknown'    : no profile has this code (a wrong or old QR)
create function public.check_in(p_public_id text, p_by uuid)
returns table (status text, user_id uuid, name text, checked_in_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_user uuid;
  v_name text;
  v_at   timestamptz;
begin
  select p.user_id, coalesce(nullif(p.data #>> '{basics,name}', ''), d.data #>> '{basics,name}')
    into v_user, v_name
    from public.profiles p
    left join public.profile_drafts d on d.user_id = p.user_id
   where p.public_id = p_public_id;
  if v_user is null then
    return query select 'unknown'::text, null::uuid, null::text, null::timestamptz;
    return;
  end if;

  insert into public.attendance (user_id, checked_in_by) values (v_user, p_by)
  on conflict on constraint attendance_pkey do nothing
  returning attendance.checked_in_at into v_at;
  if v_at is not null then
    return query select 'checked_in'::text, v_user, v_name, v_at;
  else
    return query select 'already'::text, v_user, v_name,
                        (select a.checked_in_at from public.attendance a where a.user_id = v_user);
  end if;
end $$;

-- The attendance list for the admin: who, when, scanned by whom, newest first.
create function public.admin_attendance()
returns table (user_id uuid, name text, email text, checked_in_at timestamptz, checked_in_by text)
language sql stable security definer set search_path = '' as $$
  select a.user_id,
         coalesce(nullif(p.data #>> '{basics,name}', ''), d.data #>> '{basics,name}'),
         u.email::text,
         a.checked_in_at,
         r.email::text
    from public.attendance a
    join auth.users u on u.id = a.user_id
    left join auth.users r on r.id = a.checked_in_by
    left join public.profiles p on p.user_id = a.user_id
    left join public.profile_drafts d on d.user_id = a.user_id
   order by a.checked_in_at desc, u.email   -- the email breaks ties: never an order left to chance
$$;

-- ── Extraction tracing ───────────────────────────────────────────────────
-- Every job, live: queued, processing, done or failed, with timing and the error, newest first.
-- p_status null = every status. Failures stand out on the page; the admin sees the AI quota or a
-- broken key at once (many failures with the same message).
create function public.admin_jobs(p_status text default null, p_limit int default 100)
returns table (
  id uuid, user_id uuid, who text, kind text, status text, attempts int, error_message text,
  created_at timestamptz, started_at timestamptz, finished_at timestamptz, seconds numeric
)
language sql stable security definer set search_path = '' as $$
  select j.id, j.user_id,
         coalesce(nullif(p.data #>> '{basics,name}', ''), d.data #>> '{basics,name}', u.email::text),
         j.kind, j.status, j.attempts, j.error_message,
         j.created_at, j.started_at, j.finished_at,
         round(extract(epoch from (coalesce(j.finished_at, now()) - j.started_at))::numeric, 1)
    from public.extraction_jobs j
    left join auth.users u on u.id = j.user_id
    left join public.profiles p on p.user_id = j.user_id
    left join public.profile_drafts d on d.user_id = j.user_id
   where p_status is null or j.status = p_status
   order by j.created_at desc, j.id
   limit least(greatest(coalesce(p_limit, 100), 1), 500)
$$;

-- Server only: the routes check the role first, then call these with the service role.
revoke execute on function public.check_in(text, uuid) from public, anon, authenticated;
revoke execute on function public.admin_attendance() from public, anon, authenticated;
revoke execute on function public.admin_jobs(text, int) from public, anon, authenticated;
grant execute on function public.check_in(text, uuid) to service_role;
grant execute on function public.admin_attendance() to service_role;
grant execute on function public.admin_jobs(text, int) to service_role;
