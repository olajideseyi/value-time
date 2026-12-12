alter table public.assignments
 add column if not exists available_at timestamptz,
 add column if not exists lecturer_name text,
 add column if not exists assignment_type text,
 add column if not exists marks numeric(8,2),
 add column if not exists source text,
 add column if not exists source_fingerprint text,
 add column if not exists portal_status text;
create unique index if not exists assignments_user_source_fingerprint_uidx on public.assignments(user_id,source_fingerprint) where source_fingerprint is not null;
alter table public.reminders add column if not exists source_key text;
create unique index if not exists reminders_user_source_key_uidx on public.reminders(user_id,source_key) where source_key is not null;
alter table public.user_preferences add column if not exists abu_portal_check_enabled boolean not null default false, add column if not exists abu_portal_check_times time[] not null default array['09:00'::time,'14:00'::time,'19:00'::time];
