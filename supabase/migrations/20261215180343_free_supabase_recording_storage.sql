-- Value Time free-first private recording storage.
-- Keep the bucket private and scope every object to the authenticated user's UUID.
insert into storage.buckets (id, name, public, file_size_limit)
values ('recordings', 'recordings', false, 52428800)
on conflict (id) do update
set public = false,
    file_size_limit = 52428800;

alter table public.recordings
  alter column storage_provider set default 'supabase_storage';

alter table public.recordings
  drop constraint if exists recordings_storage_provider_check;

alter table public.recordings
  add constraint recordings_storage_provider_check
  check (storage_provider in ('supabase_storage', 'cloudflare_r2'));

drop policy if exists "Users can read their own recording objects" on storage.objects;
create policy "Users can read their own recording objects"
  on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can upload their own recording objects" on storage.objects;
create policy "Users can upload their own recording objects"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can delete their own recording objects" on storage.objects;
create policy "Users can delete their own recording objects"
  on storage.objects for delete to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can update their own recording objects" on storage.objects;
create policy "Users can update their own recording objects"
  on storage.objects for update to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);
