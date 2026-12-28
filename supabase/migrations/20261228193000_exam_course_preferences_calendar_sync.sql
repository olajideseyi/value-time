alter table public.exam_study_plans
  add column if not exists study_end_date date not null default date '2027-02-26';

create table if not exists public.exam_course_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_code text not null,
  course_title text not null,
  enabled boolean not null default true,
  preferred_start_time time not null default time '18:00',
  duration_minutes integer not null default 50 check (duration_minutes between 15 and 180),
  study_days smallint[] not null default array[1,4]::smallint[],
  session_type text not null default 'study'
    check (session_type in ('study','practice','revision','mock_test')),
  updated_at timestamptz not null default now(),
  unique (user_id, course_code),
  constraint exam_course_preferences_days_valid
    check (study_days <@ array[0,1,2,3,4,5,6]::smallint[])
);

alter table public.exam_course_preferences enable row level security;
revoke all on public.exam_course_preferences from anon, public;
grant select, insert, update, delete on public.exam_course_preferences to authenticated;
drop policy if exists exam_course_preferences_own on public.exam_course_preferences;
create policy exam_course_preferences_own on public.exam_course_preferences
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter table public.schedule_entries
  add column if not exists exam_study_session_id uuid
  references public.exam_study_sessions(id) on delete cascade;

create unique index if not exists schedule_entries_exam_study_session_unique
  on public.schedule_entries(exam_study_session_id)
  where exam_study_session_id is not null;

create index if not exists exam_course_preferences_user_idx
  on public.exam_course_preferences(user_id, course_code);
