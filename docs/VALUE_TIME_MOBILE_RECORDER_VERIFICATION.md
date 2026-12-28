# Value Time mobile recorder and PWA verification

## PWA installation
- Android Chrome: install from the browser prompt/menu, confirm the browser's app-installed event, then launch from the home-screen icon. The app must report installed only in standalone display mode or after the browser confirms installation.
- iPhone/iPad: open Value Time in Safari, use Share > Add to Home Screen, then launch from the Home Screen. Safari's standalone navigator flag is used to identify the installed launch.
- Dismiss the install prompt and verify the app does not claim it was installed.
- Open the site in a normal browser tab after installation and verify it does not falsely claim the current tab is the installed app.

## Mobile recording
- Android Chrome: grant camera and microphone permissions, record a short clip, stop, preview, download, and verify the file persists after reload.
- iPhone Safari: grant camera and microphone permissions, record a short clip, stop, preview, download, and verify the file persists after reload.
- Deny either permission and verify the UI reports a useful error without leaving the recorder stuck in a recording state.
- Test a longer recording and low-storage failure behaviour before relying on it for a class.
- For screen capture, use Android's native companion recorder or iOS Control Centre screen recording and import the saved file into the web library.
- Cloud backup requires the recording metadata migration to be applied to the correct Supabase project before camera recordings can be labelled as camera recordings in cloud metadata.

## Known platform boundary
Mobile web camera/microphone capture is not equivalent to phone-screen capture or internal system-audio capture. iOS does not expose a general web API for recording other apps' screen/audio. Android full-screen capture remains in the separate native companion app and currently records video without audio.
