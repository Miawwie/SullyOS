# SullyOS Smooth UI

Isolated Android/WebView performance layer.

## What it does

- Detects constrained Android hardware using CPU count, device memory and Data Saver.
- Applies scoped scrolling rules to Android scroll containers.
- Reduces expensive wallpaper/backdrop/drop-shadow filters only on constrained devices.
- Tracks Capacitor app foreground/background state without reloading the WebView.
- Optionally records Long Tasks in memory when the URL includes `?sully-perf`.

## Existing native ownership intentionally preserved

SullyOS already owns keyboard viewport geometry in `utils/iosStandalone.ts`, uses
Capacitor Keyboard with native resize in `capacitor.config.json`, and routes native
Back through the single listener in `components/PhoneShell.tsx`. This module does
not register competing keyboard or Back listeners.

## Diagnostics

Open the app with `?sully-perf` and inspect `window.__SULLY_PERFORMANCE__`
in WebView remote debugging. The buffer is in-memory only and is never uploaded.

## Integration

Imported once from `appEntry.tsx`. No app screens, API clients, storage schemas,
or navigation state are modified.
