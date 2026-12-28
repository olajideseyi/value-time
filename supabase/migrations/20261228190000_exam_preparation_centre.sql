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
alter table public.exam_study_sessions add column if not exists is_generated boolean not null default false;
create index if not exists exam_study_sessions_generated_idx on public.exam_study_sessions(user_id,scheduled_start) where is_generated=true;
alter table public.exam_study_plans enable row level security;
alter table public.exam_study_sessions enable row level security;
drop policy if exists exam_study_plans_own on public.exam_study_plans;
create policy exam_study_plans_own on public.exam_study_plans for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists exam_study_sessions_own on public.exam_study_sessions;
create policy exam_study_sessions_own on public.exam_study_sessions for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,update,delete on public.exam_study_plans,public.exam_study_sessions to authenticated;

create unique index if not exists exam_study_sessions_schedule_unique on public.exam_study_sessions(user_id,scheduled_start,course_code,session_type);


-- Per-course readiness remains private to the account owner.
create table if not exists public.exam_course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_code text not null,
  readiness_score smallint not null default 0 check (readiness_score between 0 and 5),
  strengths text,
  weak_topics text,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_code)
);
alter table public.exam_course_progress enable row level security;
drop policy if exists exam_course_progress_own on public.exam_course_progress;
create policy exam_course_progress_own on public.exam_course_progress for all to authenticated
using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
grant select,insert,update,delete on public.exam_course_progress to authenticated;

-- Durable reminder outbox and delivery event history. A scheduled sender must
-- claim queued rows and update delivery_state from the provider's webhooks.
create table if not exists public.exam_reminder_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.exam_study_sessions(id) on delete cascade,
  recipient_email text not null,
  reminder_kind text not null default 'upcoming',
  scheduled_for timestamptz not null,
  delivery_state text not null default 'queued'
    check (delivery_state in ('queued','sending','sent','delivered','bounced','failed','cancelled')),
  provider_message_id text,
  attempt_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(session_id, reminder_kind, scheduled_for)
);
create index if not exists exam_reminder_outbox_due_idx
  on public.exam_reminder_outbox(scheduled_for) where delivery_state='queued';
create table if not exists public.exam_reminder_events (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid not null references public.exam_reminder_outbox(id) on delete cascade,
  event_type text not null,
  provider_event_id text,
  event_payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
alter table public.exam_reminder_outbox enable row level security;
alter table public.exam_reminder_events enable row level security;
drop policy if exists exam_reminder_outbox_own on public.exam_reminder_outbox;
create policy exam_reminder_outbox_own on public.exam_reminder_outbox for select to authenticated
using (user_id=(select auth.uid()));
drop policy if exists exam_reminder_events_own on public.exam_reminder_events;
create policy exam_reminder_events_own on public.exam_reminder_events for select to authenticated
using (exists(select 1 from public.exam_reminder_outbox o where o.id=reminder_id and o.user_id=(select auth.uid())));
grant select on public.exam_reminder_outbox,public.exam_reminder_events to authenticated;
