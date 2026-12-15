-- Private cloud recording metadata for Value Time.
-- Media bytes live in private Cloudflare R2; Postgres stores metadata only.
create table if not exists public.recordings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 240),
  object_key text not null unique,
  storage_provider text not null default 'cloudflare_r2'
    check (storage_provider = 'cloudflare_r2'),
  mime_type text not null check (
    mime_type like 'video/%' or mime_type like 'audio/%'
  ),
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 2147483648),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  source text not null default 'import' check (source in ('screen', 'import')),
  status text not null default 'ready' check (status in ('ready', 'deleting')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recordings_object_key_owner_prefix
    check (split_part(object_key, '/', 1) = user_id::text)
);

create index if not exists recordings_user_created_idx
  on public.recordings (user_id, created_at desc);
create index if not exists recordings_expiry_idx
  on public.recordings (expires_at)
  where expires_at is not null;

alter table public.recordings enable row level security;

drop policy if exists "Users can read their own recordings" on public.recordings;
create policy "Users can read their own recordings"
  on public.recordings for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own recordings" on public.recordings;
create policy "Users can create their own recordings"
  on public.recordings for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own recordings" on public.recordings;
create policy "Users can update their own recordings"
  on public.recordings for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own recordings" on public.recordings;
create policy "Users can delete their own recordings"
  on public.recordings for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.recordings to authenticated;
revoke all on public.recordings from anon;
