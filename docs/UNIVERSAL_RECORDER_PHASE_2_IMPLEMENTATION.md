# Universal Recorder — Free-first Cloud Backup

Date: 2026-12-15

## Delivered

- Authenticated `/recorder` workspace.
- Desktop browser screen capture where `getDisplayMedia()` and `MediaRecorder` are supported.
- Economy, standard and high bitrate presets; pause, resume and stop controls.
- Local-first IndexedDB library with import of native phone recordings, preview, search, rename, download and delete.
- Private Supabase Storage backup, cross-device cloud library, signed preview links, download and delete.
- Resumable TUS uploads to Supabase Storage, with progress reporting and retry/resume support.
- Cloud files are stored under the authenticated user's UUID folder. The bucket is private and Storage RLS restricts access to that owner folder.

## Supabase production configuration

- Project: `emcspruiboxkixcyokka`.
- Private bucket: `recordings`.
- Maximum object size: 50 MiB.
- Migration: `supabase/migrations/20261215180343_free_supabase_recording_storage.sql`.
- The migration was applied to the production project and the bucket/policies were verified.
- Existing `alarm-audio` and `assignment-submissions` buckets were not modified.

## Upload behavior

- Files up to 50 MiB can be backed up.
- The app obtains the signed-in user's access token and sends it to the Supabase TUS endpoint.
- TUS chunk size is 6 MiB as required by Supabase's current resumable upload guidance.
- Progress is shown on the local recording's cloud-backup control.
- TUS fingerprints allow the client to find and resume an interrupted upload from the same browser.
- The local recording is retained after cloud backup; backup does not silently remove the local copy.
- A successful upload is followed by an owner-scoped metadata insert in `public.recordings`.
- Cloud playback uses a private signed URL with a one-hour expiry.

## Free-plan constraints

- Supabase Free currently includes 1 GB Storage and a 50 MB maximum file upload. The 1 GB allowance is shared by the whole Supabase project across buckets; it is not a per-user allowance or a guarantee of unlimited storage.
- The application enforces the 50 MiB per-file limit before upload. It does not yet implement authoritative global quota reservation/enforcement, so project owners must monitor Storage usage in Supabase.
- Large uploads are resumable, but a TUS upload URL itself is time-limited by Supabase; if it expires, the client may need to start a new upload.
- No Cloudflare R2 bucket or card-backed R2 setup is required for this free-first implementation.

## Platform limitations

- Browser screen capture is primarily for supported desktop browsers and requires user permission each time.
- On mobile, users can import a recording made with the phone's native screen recorder. A PWA cannot be assumed to capture other apps or record in the background.
- Native Android MediaProjection and iOS ReplayKit support require separate native-app work.
- Audio capture depends on the selected source, browser and operating system. The app reports whether a shareable audio track was provided; it does not guarantee system audio or microphone capture in every environment.
- Clearing browser data or browser storage eviction may remove local IndexedDB recordings. Users should keep important downloads until they confirm cloud backup.

## Remaining development

1. Add authoritative project-wide quota protection and a clear low-storage warning. This must account for the fact that Supabase Free storage is shared across all buckets.
2. Add safe cleanup/reconciliation for orphaned Storage objects or metadata rows, with retry handling.
3. Add real-device testing for desktop capture, Android/iOS import, playback and interrupted TUS transfers.
4. Configure a Cloudflare deployment workflow only after the required account ID and scoped API token secrets are confirmed in GitHub. The existing workflow validates and builds; it does not deploy.
5. Treat native Android/iOS recording as a separate app initiative, not a PWA promise.
