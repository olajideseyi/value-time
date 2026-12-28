-- Exam Preparation Centre: flexible personal study preferences and auditable study sessions.
create table if not exists public.exam_study_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_target_minutes integer not null default 120 check (daily_target_minutes between 30 and 360),
  session_start_time time not null default '20:00',
  timezone text not null default 'Africa/Lagos',
  preferred_window text not null default 'flexible' check (preferred_window in ('evening','late_night','early_morning','flexible')),
  study_days smallint[] not null default array[0,1,2,3,4,5,6]::smallint[],
  session_one_minutes integer not null default 50 check (session_one_minutes between 15 and 120),
  session_two_minutes integer not null default 50 check (session_two_minutes between 15 and 120),
  review_minutes integer not null default 20 check (review_minutes between 5 and 60),
  email_enabled boolean not null default true,
  reminder_minutes integer[] not null default array[30,10]::integer[],
  smart_reschedule_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint exam_study_days_valid check (study_days <@ array[0,1,2,3,4,5,6]::smallint[])
);
create table if not exists public.exam_study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  course_code text not null,
  course_title text not null,
  scheduled_start timestamptz not null,
  duration_minutes integer not null default 50 check (duration_minutes between 5 and 180),
  session_type text not null default 'study' check (session_type in ('study','practice','revision','mock_test')),
  status text not null default 'planned' check (status in ('planned','completed','missed','rescheduled','skipped')),
  completed_minutes integer not null default 0 check (completed_minutes between 0 and 180),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists exam_study_sessions_user_start_idx on public.exam_study_sessions(user_id,scheduled_start);
alter table public.exam_study_plans enable row level security;
alter table public.exam_study_sessions enable row level security;
drop policy if exists exam_study_plans_own on public.exam_study_plans;
create policy exam_study_plans_own on public.exam_study_plans for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists exam_study_sessions_own on public.exam_study_sessions;
create policy exam_study_sessions_own on public.exam_study_sessions for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,update,delete on public.exam_study_plans,public.exam_study_sessions to authenticated;

create unique index if not exists exam_study_sessions_schedule_unique on public.exam_study_sessions(user_id,scheduled_start,course_code,session_type);
