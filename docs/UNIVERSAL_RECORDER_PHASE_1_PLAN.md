# Universal Recorder — Phase 1 Foundation Plan

Status: Phase 1 planning baseline
Date: 2026-12-15
Repository: olajideseyi/value-time
Base: main at fb0074cd4822ac3d0d81e3d73d3c4bb7ef4b1425
Working branch: feat/universal-recorder-phase-1

## Product goal

Add a cross-platform recording service to Value Time. Users should be able to manage recordings from Android, iPhone/iPad, Windows, macOS and supported browsers through one account and one library. Recording capabilities must be honest about operating-system and browser restrictions.

The recorder is a general Value Time module, not a student-only feature. It must support classes, business meetings, presentations, training and other permitted sessions.

## Existing platform baseline (verified)

- Next.js App Router, TypeScript and React, deployed with OpenNext on Cloudflare Workers.
- Supabase Auth and PostgreSQL project: emcspruiboxkixcyokka (active and healthy; PostgreSQL 17).
- Existing PWA manifest, install prompt and service worker.
- Existing Supabase Storage use for private assignment submissions and alarm audio.
- Existing per-user Row Level Security and user activity analytics.
- Existing workspace-aware navigation in the sidebar.
- Existing Super Admin analytics and audit-log foundations.
- Current application package has no dedicated recorder, media-processing or native mobile application package.
- The public app response currently sets Permissions-Policy to camera=(), microphone=(), geolocation=(). This intentionally blocks camera/microphone access and must be reviewed before any microphone-enabled recording work. Any future policy change must be narrowly scoped and tested; do not simply enable every permission globally.
- Existing app is a PWA, but the PWA alone cannot provide unrestricted native screen capture on mobile.

## Platform strategy

### Web / PWA
- Responsive recording library, upload/import, metadata, notes, settings and storage management on phones, tablets and computers.
- Desktop browser recording may use getDisplayMedia and MediaRecorder where the browser supports the requested capture source and audio tracks.
- Before starting, inspect returned media tracks and clearly show what will and will not be captured.
- Require a user gesture and explicit browser permission. Do not promise capture of every meeting app's internal audio.
- Android mobile browsers currently do not provide a dependable getDisplayMedia() path; use native Android capture or a guided native-screen-recording/import workflow.
- iOS/iPadOS Safari 27+ appears to support getDisplayMedia(); detect capability at runtime and provide a native/import fallback for unsupported versions and browser shells.

### Android companion capability
- Native Android integration using the operating system's approved screen-capture permission flow (MediaProjection).
- Recording must be visible and user initiated, respect system indicators/consent, and follow Android foreground-service and audio-capture restrictions.
- Capture availability and audio source support must be detected per device/OS version.

### iOS and iPadOS capability
- Test Safari 27+ getDisplayMedia() as a browser/PWA capture path; browser support is new and must be validated on real devices, including available audio tracks and background behaviour.
- For native iOS 27+ capture, evaluate Apple's ScreenCaptureKit and system content-sharing picker. For older supported OS versions, evaluate ReplayKit and the native screen-recording/import workflow.
- Respect system UI, entitlements, app restrictions and audio/privacy rules.
- Do not promise unrestricted capture of every app or its internal audio.

### Desktop future option
- Start with browser-based capture.
- Consider a desktop companion or OBS integration only if testing shows browser capture is insufficient.

## Shared architecture

- Existing Next.js application remains the user-facing product and shared library.
- Existing Supabase Auth remains the identity provider.
- PostgreSQL stores recording metadata, ownership, status, settings and storage references only.
- Cloudflare R2 is the preferred candidate for large media objects; account availability and upload constraints still need checking. As of the Phase 1 research on 2026-12-15, the Standard free allowance is 10 GB-month, 1 million Class A operations and 10 million Class B operations monthly, with no egress charge. Cloudflare announced Standard storage pricing will rise from $0.015 to $0.0185/GB-month for new pay-as-you-go subscriptions from 2027-01-01, and for existing subscriptions from 2027-03-15. Recheck before launch.
- Cloudflare Workers/OpenNext provide authenticated orchestration and short-lived upload/download authorisation.
- Media objects must remain private by default. Use short-lived signed access and ownership checks.
- Large video/audio bytes must not be stored in PostgreSQL rows.
- Uploads should be resumable where supported, retryable and verifiable.
- Local-first mode must work without cloud upload. Never delete a local original until the cloud copy is verified and the user has enabled the relevant cleanup policy.

## Proposed data model (design only; no database changes in Phase 1)

Reuse existing Auth identity and create a small, purpose-built schema only after confirming exact storage and access requirements:

- recordings: owner, title, category, device/platform, capture profile, duration, size, status, timestamps and privacy metadata.
- recording_assets: storage provider/key, media type, size, checksum, processing state and verified upload state.
- recording_upload_jobs: resumable upload state, retries, errors and completion.
- recording_notes: user-owned notes and timestamp bookmarks.
- recording_preferences: default quality, local/cloud preference, Wi-Fi-only sync and retention controls.
- optional recording_sessions: scheduled session metadata if existing timetable/meeting records cannot be safely reused.

All user-owned rows need RLS policies scoped to auth.uid(). Storage access must independently enforce owner paths and private bucket policies. Never rely on hidden navigation or client-side checks for authorisation.

## Recording and storage profiles

Initial selectable profiles should be validated on real devices before final bitrate targets are fixed:
- Economy: lower resolution/bitrate for long sessions and limited storage.
- Standard: balanced 720p-class profile where supported.
- High: 1080p-class profile where supported.
- Audio only: when the user explicitly chooses it and the platform permits it.

Show estimated storage before recording, actual size after recording, and warnings when available storage is low. Estimates are approximate and must be labelled as such.

## Privacy, safety and user control

- Explicit start/stop controls and visible recording state; no silent capture.
- Remind users to obtain consent and comply with meeting, school, workplace and local rules.
- Never bypass operating-system permissions or app-level capture restrictions.
- Detect and disclose actual video, system/app audio and microphone tracks independently.
- No private recording content, transcripts, titles or notes in Super Admin usage analytics.
- Analytics may record aggregate feature use, device/browser capability, upload outcomes, storage totals and error codes.
- Private-by-default media, signed URLs, ownership isolation, retention controls and account-deletion handling.
- Provide a clear local-only mode and a clear cloud-sync opt-in.

## Phase 1 decisions and deliverables

1. Keep the recorder inside the existing Value Time repository and Supabase project.
2. Build a responsive web/PWA experience plus native mobile capture capabilities; do not force a PC-only workflow.
3. Start local-first, with optional cloud backup/sync.
4. Use object storage for media; keep PostgreSQL for metadata.
5. Build desktop browser recording and mobile native/import paths as separate capture adapters feeding one library.
6. Do not add database tables, buckets, secrets, billing or production permissions during this planning phase.
7. Before implementation, complete a storage inventory, verify R2 account configuration and current pricing, review mobile platform capture requirements, and write an explicit migration/RLS/storage-policy design.

## Known blockers / follow-up checks before Phase 2

- Inspect current Supabase Storage buckets and policies through an authorised storage-management view; current source confirms private assignment-submission and alarm-audio usage, but this audit has not yet enumerated every live bucket.
- Confirm whether Cloudflare R2 is enabled on the user's account and review current free allowance/pricing and upload limits.
- Confirm target minimum Android and iOS versions and whether the user wants app-store distribution or an installable/private beta first.
- Verify Safari 27+ screen capture on physical iPhones/iPads; current compatibility data indicates iOS Safari 27 support, while Android Chrome/Firefox mobile remain unsupported for getDisplayMedia().
- For iOS 27+, evaluate ScreenCaptureKit; Apple documentation says it uses the system content-sharing picker and requires user permission.
- Test desktop browser capture compatibility, including returned audio tracks, across Chrome/Edge/Firefox/Safari.
- Review the global Permissions-Policy and introduce only the narrowly required permissions for recording.
- Review retention, maximum recording duration, upload size and free storage allowance before defining user-facing limits.

## Phase 1 exit criteria

- Architecture and platform limitations documented.
- Existing repository and database baseline recorded.
- No production schema, bucket, secret or deployment changes made.
- Phase 2 implementation tasks can be scoped without risking existing Value Time features.


## Research references checked 2026-12-15

- MDN Screen Capture API: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia
- Web Platform Features Explorer screen-capture compatibility: https://web-platform-dx.github.io/web-features-explorer/features/screen-capture/
- Apple ScreenCaptureKit iOS capture sample (iOS 27+): https://developer.apple.com/documentation/screencapturekit/capturing-screen-content-on-ios
- Apple ScreenCaptureKit overview: https://developer.apple.com/documentation/ScreenCaptureKit
- Android MediaProjection requirements: https://developer.android.com/media/grow/media-projection
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Cloudflare R2 pricing change announced 2026-12-08: https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/

Research note: iOS browser support has changed recently. Older compatibility pages may still report Safari on iOS as unsupported; Safari 27 was released September 14, 2026 and current browser compatibility data records iOS Safari 27 support for screen capture. Audio capture remains browser/source dependent and must be tested, not assumed.


## Follow-up infrastructure audit (2026-12-15)

### Supabase Storage inventory

Read-only inspection of storage.buckets found exactly two existing buckets:
- alarm-audio: private; 5 MiB max; audio-only MIME allowlist.
- assignment-submissions: private; 20 MiB max; document and image MIME allowlist.

The existing storage.objects policies scope authenticated SELECT, INSERT, UPDATE (where present) and DELETE operations to the first path segment matching auth.uid(). The assignment bucket has SELECT, INSERT, UPDATE and DELETE policies. The alarm-audio bucket has SELECT, INSERT and DELETE policies. Neither bucket is appropriate for large video recordings; do not change or repurpose them.

Supabase Storage documentation confirms private buckets require RLS for download and upload operations, and public buckets allow anyone with an object URL to retrieve content. Keep recorder media private and create separate narrowly scoped storage access controls only during an approved implementation migration.

### Existing database inventory

- The public schema currently contains 26 application tables (including profiles, schedules, assignments, meetings, projects, tasks, notifications, usage events and admin audit logs).
- All 26 inspected public tables have row-level security enabled.
- No recorder-specific table was found in the inspected application schema.
- Existing user activity analytics and admin audit foundations can be extended for privacy-safe recorder adoption and service health metrics, without logging recording content.

### Security advisor

The Supabase security checks returned no critical issues. One warning remains: leaked-password protection is disabled. This is an existing account-security setting, unrelated to Recorder. It should be reviewed and enabled by the project owner in Supabase Auth settings; it was not changed during this audit.

### Cloudflare R2 status

- Repository search did not find an existing R2 integration in the default branch.
- No connected Cloudflare account-management tool is available in this environment, so R2 account enablement, bucket inventory, billing subscription date and account-specific limits could not be verified.
- Current Cloudflare documentation (checked 2026-12-15) lists the Standard free allowance as 10 GB-month, 1 million Class A requests and 10 million Class B requests monthly, with free internet egress. Standard storage pricing changes from $0.015 to $0.0185/GB-month for new pay-as-you-go subscriptions starting 2027-01-01, and existing subscriptions starting 2027-03-15. Recheck account-specific pricing before enabling or creating a bucket.

### PWA baseline

The existing manifest supports standalone installation but its description still reads "Personal productivity and academic automation". When the broader Value Time product copy is next updated, align the PWA description with the general-purpose platform. This is a product polish item, not a blocker for recorder architecture.

### Permissions-Policy finding

The current Next.js global response header explicitly sets camera=(), microphone=(), geolocation=(). The recorder will need a carefully scoped policy for microphone capture (and camera only if a future user-facing feature requires it). Do not globally enable camera/microphone without assessing route and browser behaviour. A narrowly scoped policy must be tested with the capture page before release.

## Phase 1 exit assessment

Architecture, repository baseline, Supabase database inventory, storage bucket inventory, storage RLS policy inventory, current security advisor status and known platform constraints are now documented.

Still unverified and therefore not claimed as complete:
- R2 account activation and account-specific billing settings.
- Real-device capture compatibility across target Android, iOS/iPadOS, Windows and macOS versions.
- Final minimum OS/browser versions and app distribution method.
- Production upload, retention, quota and maximum duration limits.

No production schema, bucket, secret, permissions policy, or deployment was changed during this audit.


## Final Phase 1 verification pass (2026-12-15)

### Database and storage re-check

- A fresh read-only count reports 27 public application tables; all 27 have RLS enabled and zero public tables were found with RLS disabled.
- A fresh search found no existing public table with a recorder-related name.
- The two existing private buckets remain alarm-audio (5 MiB limit) and assignment-submissions (20 MiB limit). They must remain separate from recorder media.
- Existing storage.objects policies are scoped to authenticated users and user-owned object paths for these buckets. The recorder should use its own private storage location and explicit ownership policy rather than broadening these existing policies.

### Current Supabase advisor findings

The current advisor run completed its security, performance and health checks. It reported no critical finding in the returned results. Warnings include:
- Leaked-password protection is disabled in Supabase Auth. This is an existing project-level security setting; it is not a recorder blocker and was not changed.
- Five RLS policy performance findings involving project_invitations, project_members, projects and user_activity_events, where auth functions are evaluated per row.
- Nine multiple-permissive-policy performance findings involving project_invitations, project_members, projects and tasks.
These are pre-existing application findings and should be handled in a separate, carefully tested maintenance task, not silently altered as part of Recorder Phase 1.

### Cloudflare account verification limitation

No Cloudflare account-management or R2 management connector is available in this session. Therefore R2 activation, existing buckets, account-specific billing and limits remain unverified. No R2 bucket was created and no Cloudflare settings were changed.

### Phase 1 closure decision

The architecture, platform capture strategy, repository baseline, database table/RLS inventory, Supabase Storage inventory and advisor findings are documented. No production schema, storage bucket, secret, Permissions-Policy, or deployment was changed.

Phase 1 planning and audit work is complete. Phase 2 can begin on the existing feature branch after the product owner confirms the minimum supported Android/iOS versions and whether the first mobile release should be a private beta or public app-store release. Real-device capture testing remains a Phase 2 validation requirement, not a claim of completed testing.
