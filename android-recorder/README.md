# Value Time Android Recorder

This is the first native Android companion module for Value Time. It is separate from the Next.js PWA because Android screen capture requires the operating system's MediaProjection permission and foreground-service lifecycle.

## Current scope

- Android 10 (API 29) and newer.
- User-initiated screen capture through Android's system permission prompt.
- Visible foreground notification with a Stop action.
- MP4/H.264 video saved to the device's Movies/Value Time folder.
- No silent/background recording.
- No microphone or internal-audio capture in this native Android screen-capture increment. The Value Time web recorder separately offers camera-and-microphone recording where the mobile browser supports MediaRecorder.
- No cloud upload or account login in this native Android increment; recordings remain on the phone and can be imported into the Value Time web recorder.

## Build

The repository's Android GitHub Actions workflow builds a debug APK. The APK is intended for private testing first, not public Play Store distribution.

## Mobile web recorder

The Value Time web app can record camera video and microphone audio on supported Android and iOS browsers using the browser's media permissions. This is not a screen recorder: mobile browsers do not expose a dependable cross-platform API for recording the phone display or internal app audio. For a full-screen capture, use Android's native companion recorder on Android, or the iOS Control Centre Screen Recording feature on iPhone, then import the saved video into Value Time. Browser camera recordings are saved locally first and can be backed up to the private cloud library when the account storage is configured.

## Important limitations

- Android may prevent capture of protected/DRM content or secure app windows.
- System/app audio and microphone capture are deliberately not enabled yet. Their availability depends on Android version, app policy and user consent.
- A recording must be stopped cleanly to finalise its MP4 file.
- Test on real devices from the intended Android version range before using for important classes or meetings.

## Next increments

1. Test capture and file finalisation on physical Android phones.
2. Add recording library controls and safe sharing/import into the Value Time account.
3. Add authenticated, resumable private cloud sync using the existing Supabase account and recording metadata.
4. Evaluate audio capture separately and expose the exact tracks that the device allows.
5. Add signed release builds and a controlled beta distribution path after testing.
