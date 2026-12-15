# Universal Recorder — Phase 2 Implementation

Date: 2026-12-15
Status: Browser recorder and production metadata foundation are in place. Private R2 media transport and device validation remain pending.

## Delivered

- Authenticated `/recorder` workspace using the existing Value Time shell and workspace sidebar.
- Recorder navigation in the shared Record & Review group across workspace types.
- Desktop/browser screen capture with `getDisplayMedia()` and `MediaRecorder` where supported.
- User-initiated screen selection, bitrate profiles (economy, standard, high), pause/resume/stop, and audio-track availability messaging.
- Local-first persistence in IndexedDB.
- Import of phone-native screen recordings and other audio/video files.
- Library search, playback preview, rename, download, and delete.
- Responsive layout and browser storage estimate where supported.
- Private recording metadata schema with per-user RLS, owner-prefixed object keys, MIME/size constraints, expiry metadata, and indexes.

## Production database status

The `public.recordings` table and its four owner-only RLS policies were applied directly to the verified Value Time Supabase production project (`emcspruiboxkixcyokka`) on 2026-12-15 and subsequently rechecked. The migration SQL is also committed in `supabase/migrations/20261215090000_value_time_private_recordings_metadata.sql`.

The direct SQL application is confirmed. The Supabase migration-history ledger was not independently reconciled, so do not assume the CLI migration history reflects this direct application yet. Existing `alarm-audio` and `assignment-submissions` buckets and policies were left unchanged.

## Private cloud storage architecture

- Recording bytes belong in a private Cloudflare R2 bucket; Postgres stores metadata only.
- Object keys must be namespaced under the authenticated user's UUID.
- Every upload, download, and delete request must authenticate the user and enforce ownership on the server.
- No public bucket or public media URL is permitted.
- Do not remove a local recording until the cloud object and its metadata have both been verified.
- Use resumable/multipart transfer for large recordings; do not load multi-gigabyte media fully into application memory.
- Keep R2 credentials and privileged Supabase credentials server-side only.

## Current limitations

- The current Recorder is local-first; cloud upload, cloud playback, cross-device sync, and cloud deletion are not connected.
- No R2 bucket has yet been provisioned or bound to the Value Time Worker.
- Mobile browser capture is not assumed. On mobile, users can import a file made with the device's native screen recorder.
- Captured audio depends on the selected source, browser, and operating system. The app reports whether an audio track was returned; it does not promise system audio or microphone capture in every environment.
- The current global Permissions-Policy blocks microphone access. This implementation does not request microphone access and does not weaken that policy.
- IndexedDB data may be removed if the user clears browser data or the browser evicts site storage. Users should download important recordings until cloud backup exists.
- Bitrate presets are target encoder settings, not guaranteed resolutions or exact output sizes.
- Long recordings and large imports need real-device/browser quota and memory testing.

## Infrastructure required before cloud transport can be enabled

1. Provision a private R2 bucket in the Cloudflare account that owns the `value-time` Worker.
2. Confirm the exact bucket name and configure a Worker R2 binding (for example, binding name `RECORDINGS_BUCKET`). The binding must target the real bucket; do not deploy a guessed bucket name.
3. Confirm the production Worker deployment path and required Cloudflare API permissions. The repository currently contains a validation workflow, not a dedicated Cloudflare deployment workflow.
4. Implement authenticated server routes using the existing Supabase user session, validate content type and size, enforce per-user quotas, and store only opaque owner-prefixed object keys.
5. Implement resumable upload, private playback/download, and deletion with compensation/retry handling so metadata and R2 objects cannot silently drift.
6. Add retention/expiry cleanup only after retention defaults and user controls are defined.
7. Verify with two separate user accounts that one user cannot list, read, overwrite, or delete another user's recording.

## Remaining validation

1. Test desktop capture in current Chrome, Edge, Firefox, and Safari versions, including actual audio-track behavior.
2. Test phone file import and playback on Android and iPhone/iPad.
3. Test large-file uploads, interrupted transfers, retry/resume, quota limits, and cleanup.
4. Evaluate native Android MediaProjection and iOS ReplayKit only as separate native-app work; a PWA cannot be assumed to capture other mobile apps or record in the background.
5. Merge and deploy cloud transport only after infrastructure, security checks, and device validation pass.


## Free-first private cloud storage update (15 December 2026)

- Production Supabase project has a private `recordings` Storage bucket with a 50 MiB per-object limit.
- Storage object policies restrict select, insert, update and delete to the authenticated user's UUID folder.
- The `public.recordings` metadata table accepts both `supabase_storage` and the future `cloudflare_r2` provider; new rows default to Supabase Storage.
- The Recorder UI now supports uploading a local recording to private cloud storage, listing the signed-in user's cloud library, downloading cloud files and deleting cloud files.
- Cloud upload is limited to 50 MiB per file and retries a failed upload up to three times. This initial implementation is not yet a resumable TUS upload; resumable upload, authoritative global quota enforcement and automated cleanup remain follow-up work.
- Local IndexedDB recordings are retained after backup. Cloud files remain private and require the authenticated user's session.
- Supabase Free currently includes 1 GB Storage and a 50 MB maximum file upload. This is a shared project allowance, not a per-user guarantee; the application must not advertise unlimited cloud storage.
