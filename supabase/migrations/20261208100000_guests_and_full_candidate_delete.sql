-- Own build (Ahmed, 08-12, the day before the fair): door guests, and deleting a candidate for real.
-- Checked on the live database on 08-12 (insert as service role, refused as authenticated).

-- ── Guests at the door ──────────────────────────────────────────────────
-- People who come in without a student QR: invited guests and professionals. A receptionist (or
-- the admin) types them in at the door. The list is the club's own, to hand to the university after
-- the fair: no company and no candidate ever sees it. Only the server writes or reads it.
create table public.guests (
  id          uuid primary key default gen_random_uuid(),
  first_name  text not null check (char_length(btrim(first_name)) between 1 and 80),
  last_name   text not null check (char_length(btrim(last_name)) between 1 and 80),
  phone       text not null check (char_length(btrim(phone)) between 6 and 30),
  goal        text not null check (char_length(btrim(goal)) between 1 and 500),
  -- How they heard of the fair: one value from the door form's list (lib/guests.ts HEARD_FROM).
  heard_from  text not null check (heard_from in (
    'facebook', 'instagram', 'linkedin', 'tiktok', 'university', 'friend', 'poster',
    'club_member', 'email', 'company', 'website', 'other'
  )),
  created_at  timestamptz not null default now(),
  -- The volunteer who typed it. Not a foreign key, like attendance.checked_in_by: removing a
  -- volunteer's account after the fair must not erase the guests they registered.
  created_by  uuid
);

-- Rule 3: row-level security on, and no policy at all, so a browser session reads and writes
-- nothing. The routes check the role, then use the service role (app/api/reception/guests,
-- app/api/admin/guests).
alter table public.guests enable row level security;
revoke all on public.guests from anon, authenticated;
grant select, insert, delete on public.guests to service_role;

-- ── A deleted candidate is gone everywhere ──────────────────────────────
-- Before: "Delete" removed the profile but kept the login. The overview counts logins and the
-- attendance list follows logins, so deleted candidates stayed in both (Ahmed, 08-12). Now the admin
-- route deletes the whole account (attendance cascades), and the list shows every candidate login,
-- with or without a CV, so the count on /admin and the list on /admin/candidates are the same people.
-- status 'none' = signed up, no profile yet.
drop function public.admin_candidates();
create function public.admin_candidates()
returns table (
  user_id uuid, email text, name text, status text, hidden boolean,
  looking_for text, created_at timestamptz, approved_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select u.id,
         u.email::text,
         coalesce(nullif(p.data #>> '{basics,name}', ''), d.data #>> '{basics,name}'),
         coalesce(p.status, 'none'),
         coalesce(p.hidden, false),
         p.looking_for,
         coalesce(p.created_at, u.created_at),
         p.approved_at
    from auth.users u
    left join public.profiles p on p.user_id = u.id
    left join public.profile_drafts d on d.user_id = u.id
   where u.raw_app_meta_data ->> 'role' = 'candidate'
   order by coalesce(p.created_at, u.created_at) desc, u.email
$$;
revoke execute on function public.admin_candidates() from public, anon, authenticated;
grant execute on function public.admin_candidates() to service_role;

-- The overview gains the guest count.
create or replace function public.admin_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  with today as (
    select (date_trunc('day', now() at time zone 'Africa/Tunis') at time zone 'Africa/Tunis') as since
  )
  select jsonb_build_object(
    'candidates',        (select count(*) from auth.users u where u.raw_app_meta_data ->> 'role' = 'candidate'),
    'approved_profiles', (select count(*) from public.profiles where status = 'approved'),
    'draft_profiles',    (select count(*) from public.profiles where status = 'draft'),
    'hidden_profiles',   (select count(*) from public.profiles where hidden),
    'companies',         (select count(*) from public.companies),
    'guests',            (select count(*) from public.guests),
    'jobs_queued',       (select count(*) from public.extraction_jobs where status = 'queued'),
    'jobs_failed_today', (select count(*) from public.extraction_jobs, today
                           where status = 'failed' and coalesce(finished_at, updated_at) >= today.since),
    'jobs_done_today',   (select count(*) from public.extraction_jobs, today
                           where status = 'done' and coalesce(finished_at, updated_at) >= today.since)
  )
$$;
