create table if not exists public.user_activity_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 event_name text not null check (event_name in ('page_view','feature_action')),
 route text not null check (char_length(route) between 1 and 240),
 metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata)='object'),
 created_at timestamptz not null default now()
);
create index if not exists user_activity_events_created_at_idx on public.user_activity_events(created_at desc);
create index if not exists user_activity_events_user_created_idx on public.user_activity_events(user_id,created_at desc);
alter table public.user_activity_events enable row level security;
drop policy if exists "Members record their own activity" on public.user_activity_events;
create policy "Members record their own activity" on public.user_activity_events
 for insert to authenticated
 with check (user_id=(select auth.uid()));
drop policy if exists "Only the platform owner reads activity" on public.user_activity_events;
create policy "Only the platform owner reads activity" on public.user_activity_events
 for select to authenticated
 using (lower(coalesce((select auth.jwt()->>'email'),''))='olajideseyi7465@gmail.com');
grant insert on public.user_activity_events to authenticated;
grant select on public.user_activity_events to authenticated;
revoke update,delete on public.user_activity_events from anon,authenticated;
