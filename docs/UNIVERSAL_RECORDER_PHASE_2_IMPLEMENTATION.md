# Universal Recorder — Phase 2 Implementation

Date: 2026-12-15
Status: Initial web foundation implemented; CI and device validation pending.
Branch: feat/universal-recorder-phase-1
Pull request: https://github.com/olajideseyi/value-time/pull/3

## Delivered in this increment

- Authenticated `/recorder` workspace using the existing Value Time shell and workspace sidebar.
- Recorder navigation entry under Work & Business.
- Desktop/browser screen capture using `navigator.mediaDevices.getDisplayMedia()` and `MediaRecorder` when available.
- User-initiated browser permission, screen share selection, bitrate profiles (economy, standard, high), pause/resume/stop, and capture audio-track availability messaging.
- Local-first recording persistence in IndexedDB.
- Local media import for phone-native screen recordings and other video/audio files.
- Library search, playback preview, rename, download and delete.
- Responsive layout for desktop and mobile screens.
- Browser storage usage estimate where the browser exposes it.

## Current limitations (intentional)

- This increment does not yet upload media to cloud storage or synchronise across devices.
- Mobile browser capture is not assumed. On mobile, users can import a file made with the device's native screen recorder.
- Captured audio depends on the selected source, browser and operating system. The app reports whether an audio track was returned; it does not promise system audio or microphone capture in every environment.
- The current global Permissions-Policy blocks microphone access. This implementation does not request microphone access and does not weaken that policy.
- Local IndexedDB data may be removed if the user clears browser data or the browser evicts site storage. Users should download important recordings until cloud backup exists.
- Bitrate presets are target encoder settings, not guaranteed resolutions or exact output sizes.
- Long recordings and large imports need real-device/browser quota and memory testing.

## Next engineering tasks

1. Run and pass the existing GitHub Actions typecheck/build workflow.
2. Validate Chrome/Edge/Firefox/Safari desktop capture and actual audio tracks.
3. Validate phone file import and playback on Android and iPhone/iPad.
4. Add storage persistence/quota warnings and safer large-file handling.
5. Confirm Cloudflare R2 account configuration and implement authenticated private resumable uploads.
6. Design and review a separate recorder metadata migration with RLS; do not repurpose existing alarm-audio or assignment-submissions buckets.
7. Build native Android MediaProjection capture and evaluate iOS native/browser capture based on tested OS versions.
8. Only after checks and review, merge and deploy through the normal Value Time release process.
