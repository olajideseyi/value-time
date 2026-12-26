-- Preserve the source of mobile camera-and-microphone recordings in the cloud library.
alter table public.recordings
  drop constraint if exists recordings_source_check;

alter table public.recordings
  add constraint recordings_source_check
  check (source in ('screen', 'camera', 'import'));
