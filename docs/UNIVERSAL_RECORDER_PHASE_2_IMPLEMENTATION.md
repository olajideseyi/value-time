# Universal Recorder — Phase 2 Implementation

Date: 2026-12-15
Status: Browser recorder foundation and private metadata schema committed; cloud media transport and device validation remain pending.
Branch: feat/universal-recorder-phase-1
Pull request: https://github.com/olajideseyi/value-time/pull/3

## Delivered in this increment

- Authenticated `/recorder` workspace using the existing Value Time shell and workspace sidebar.
- Recorder navigation entry in a shared Record & Review group, visible across workspace types.
- Desktop/browser screen capture using `navigator.mediaDevices.getDisplayMedia()` and `MediaRecorder` when available.
- User-initiated browser permission, screen share selection, bitrate profiles (economy, standard, high), pause/resume/stop, and capture audio-track availability messaging.
- Local-first recording persistence in IndexedDB.
- Local media import for phone-native screen recordings and other video/audio files.
- Library search, playback preview, rename, download and delete.
- Responsive layout for desktop and mobile screens.
- Browser storage usage estimate where the browser exposes it.
- Added a dedicated `public.recordings` metadata migration for private Cloudflare R2 objects. The migration includes per-user row-level security, user-prefixed object keys, file type/size validation, expiry metadata, and ownership indexes.
- Existing `alarm-audio` and `assignment-submissions` buckets and policies remain unchanged.

## Cloud storage architecture

- Recording bytes belong in a private Cloudflare R2 bucket; Postgres stores metadata only.
- Every object key is namespaced under the authenticated user's UUID.
- The app must authenticate every upload, download, and delete request; no public recording URLs.
- The metadata migration is committed to this branch but has **not** been applied to the live Supabase database.
- R2 bucket provisioning, private upload/download transport, resumable transfer support, quota enforcement, and cleanup jobs are not yet connected.
- Do not remove a local recording until the cloud object and metadata have both been verified.

## Current limitations (intentional)

- This increment does not yet upload media to cloud storage or synchronise across devices.
- Mobile browser capture is not assumed. On mobile, users can import a file made with the device's native screen recorder.
- Captured audio depends on the selected source, browser and operating system. The app reports whether an audio track was returned; it does not promise system audio or microphone capture in every environment.
- The current global Permissions-Policy blocks microphone access. This implementation does not request microphone access and does not weaken that policy.
- Local IndexedDB data may be removed if the user clears browser data or the browser evicts site storage. Users should download important recordings until cloud backup exists.
- Bitrate presets are target encoder settings, not guaranteed resolutions or exact output sizes.
- Long recordings and large imports need real-device/browser quota and memory testing.

## Remaining engineering tasks

1. Confirm the Cloudflare R2 bucket name, region/account setup, and desired maximum upload size.
2. Implement authenticated private R2 upload/download/delete routes with resumable transfers and server-side ownership checks.
3. Apply and verify the recordings metadata migration against the verified Value Time Supabase project.
4. Add per-user storage quotas, usage reporting, optional retention/expiry cleanup, and upload retry/resume UI.
5. Validate Chrome/Edge/Firefox/Safari desktop capture and actual audio tracks.
6. Validate phone file import and playback on Android and iPhone/iPad.
7. Build native Android MediaProjection capture and evaluate iOS native/browser capture based on tested OS versions.
8. Only after checks and review, merge and deploy through the normal Value Time release process.
