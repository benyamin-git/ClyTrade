# Platforms & Releases

ClyTrade 0.13.1 ships as one app in three forms: an installable **PWA** (the reference platform), a **Windows** desktop app (`.exe`) and an **Android** app (`.apk`). All three run the same frontend, calculations and local database layer.

## Platforms and notifications in 0.13.1

- **Web/PWA**: installable, offline app shell with prompt-mode service worker updates. Desktop browsers support foreground system notifications through browser permission and the service worker path; mobile browsers/PWAs intentionally have no OS-notification controls — the **Alerts Activity timeline is the mobile in-app inbox** while the app is open. PWA has no background monitoring.
- **Windows**: tray-resident Tauri app with WebView2, single-instance focus, a 5-minute tray timer, durable rule/usage state and combined CoinGecko quota. Foreground and background notifications share localized templates; tapping a toast opens `/alerts/overview`. Blocked permission guidance points to **Windows Settings → System → Notifications**. The installer is unsigned; SmartScreen warns on first run.
- **Android**: Tauri app with WorkManager background checks about every 15 minutes (best effort under Doze), durable native state, alerts channel/icon/grouping, and notification taps opening `/alerts/overview`. Signed with ClyTrade's release key; universal release APK.
- **iOS**: PWA-only, no native iOS build is planned. Install from Safari via **Share → Add to Home Screen**; mobile PWA notification scope (in-app Activity inbox) applies. Background monitoring is unavailable on iOS.

## Version numbers and artifacts

Versions follow Semantic Versioning; **0.13.x releases are pre-1.0 updates leading to 1.0.0**, the first stable release. The current version appears at the bottom of Settings → Preferences with the platform. Every release artifact carries the release tag in its filename:

- `ClyTrade-v0.13.1-windows-x64.exe` — portable Windows executable
- `ClyTrade-v0.13.1-windows-x64-setup.exe` — Windows NSIS installer
- `ClyTrade-v0.13.1-android-universal.apk` — Android universal APK

Release scripts (collect-artifacts, version bump) assert exact tag-derived names and reject missing, stale or ambiguous artifacts; Android collection accepts only the release universal APK. The Windows build is unsigned; Android APKs are release-key signed and update in place over older release-key installs. Builds up to 0.3.0 used per-run debug keys, so moving from those to a release-key build needs a one-time backup, uninstall and restore.

## Where builds come from and how releases run

The PWA is served from <https://benyamin-git.github.io/ClyTrade/> and updates through the in-app reload prompt when a new deployment is ready. Windows and Android builds are attached to [GitHub Releases](https://github.com/benyamin-git/ClyTrade/releases).

A `v*` tag runs the single consolidated `release.yml` workflow: preflight verifies the tag matches `package.json`, CI checks run once (web, Rust, Android JVM, Windows cargo check, accessibility matrix, audits), native builds run with SHA-pinned least-privilege actions, artifacts are asserted, release notes require a non-empty matching `CHANGELOG.md` section, a draft release is created, and the Pages PWA builds/deploys in the same workflow after checks. Manual dispatch is restricted to version tags or the default branch; non-tag runs build without publishing. Pages deploy skips on version mismatch. No feature work should rely on a tag for verification.

## Data is per install and updates

Each install has its own local database sandbox; PWA, Windows and Android do not share data. Move data with **Export backup / Import** (schema v4). Updates: PWA offers Reload when a new version is ready; Windows installs over the old version keeping data; Android installs the newer APK over the old release-key app keeping data — do not uninstall first. Export a backup before updates as a safety net.

## 0.5.0 historical note

0.5 introduced the serverless market-data layer and Alerts tab (schema v3 backups, Android/Windows background monitoring). Those features have since evolved into 0.13.1's snapshot/queue v2, durable state, combined quota accounting, notification parity/tap routing, v4 backups, onboarding and accessibility work; use the current sections above rather than 0.5 behavior for 0.13.1.
