alter table public.schedule_entries
  add column if not exists google_calendar_delete_pending boolean not null default false;

alter table public.schedule_entries
  drop constraint if exists schedule_entries_exam_study_session_id_fkey;

alter table public.schedule_entries
  add constraint schedule_entries_exam_study_session_id_fkey
  foreign key (exam_study_session_id)
  references public.exam_study_sessions(id)
  on delete set null;

create index if not exists schedule_entries_google_delete_pending_idx
  on public.schedule_entries(user_id)
  where google_calendar_delete_pending = true;
