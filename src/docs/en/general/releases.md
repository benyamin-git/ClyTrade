# Platforms & Releases

ClyTrade ships as one app in three forms: an installable **PWA**, a **Windows**
desktop app (`.exe`) and an **Android** app (`.apk`). All three run the same
code, the same calculations and the same local database layer.

## Why native builds exist

The PWA is the default and the source of truth: install it from the browser and
it keeps working offline. The Windows and Android builds exist for the places
where a browser install is awkward — a desktop window that always opens as an
app, or a launcher icon that survives without a browser profile. They wrap the
same web app in the operating system's own webview (WebView2 on Windows, the
Android System WebView on Android). There is no second codebase and no server.

## Version numbers

Versions follow [Semantic Versioning](https://semver.org): `MAJOR.MINOR.PATCH`.
While ClyTrade is `0.x`, expect breaking changes between minor versions;
`1.0.0` is the first stable release. Test builds may carry a suffix such as
`0.1.0-rc.1`.

Every `0.x` release is published as a **pre-release** on GitHub, so the "Latest
release" badge stays reserved for `1.0.0`. Pre-release means "use it, but
expect changes" — the app is fully functional, it is just not the stable
milestone yet.

**Settings → Preferences** shows the exact build you are running at the bottom
of the page, followed by the platform (`Web`, `Windows`, `Android`). The same
version appears in the Windows file properties and in the Android app info, so
"which build do I have?" is always answerable without opening the app.

## 0.5.0 — Price alerts

0.5.0 adds a serverless market-data layer for crypto and a top-level **Alerts**
tab: custom price and percent rules, target/stop alerts for open trades,
optional auto-close, and automatic portfolio prices. Background monitoring is
opt-in and exists only in the Android and Windows builds — Android checks about
every 15 minutes and Windows every 5 minutes while it stays in the tray. The PWA
checks prices only while it is open and visible. **Alerts** under Features
explains the provider budgets, refresh intervals and review flow.

The backup schema is now version 3. A v3 backup carries alert rules and history
and cannot be imported by a 0.4.x build, so export a backup before upgrading if
you may need to roll back. See **Data & Backups**.

## Where builds come from

The PWA needs no download: it checks for a new version in the background and
offers a reload when one is ready. It is served from
<https://benyamin-git.github.io/ClyTrade/> and redeployed whenever a
version tag is pushed. Windows and Android builds are attached to
[GitHub Releases](https://github.com/benyamin-git/ClyTrade/releases) as:

- `ClyTrade-v<version>-windows-x64.exe` — portable, no installation
- `ClyTrade-v<version>-windows-x64-setup.exe` — installer
- `ClyTrade-v<version>-android-universal.apk` — install on Android

These are test builds. Windows builds are not code-signed, so SmartScreen warns
about the unknown publisher the first time (choose **More info → Run anyway**).
Android builds are signed with ClyTrade's release key, so Android treats a newer
release-key APK as an update to the same app. Builds up to 0.3.0 were signed
with per-run debug keys, so the first release-key install from one of those
needs a one-time backup, uninstall and restore. Android still asks you to allow
installing apps from your browser or file manager.

### Install on iPhone or iPad

There is no native iOS build and none is planned. The PWA is the supported way:
open <https://benyamin-git.github.io/ClyTrade/> in **Safari** — Home Screen
installs are Safari-only — tap **Share**, then **Add to Home Screen**. The icon
runs standalone and offline like a native app.

## Data is per install

Every install owns its local database. The browser PWA, the Windows app and the
Android app do **not** share data, because the operating system gives each one
its own storage sandbox. This is intentional: an app that cannot reach across
sandboxes cannot leak your trades to another one.

To move data, use **Export backup** in Settings → Data Controls on the source
install and **Import** on the target. The backup includes your trades, assets,
settings, alert rules and alert history, plus the theme and accent, with a schema
version so a restore can tell you if the file came from a newer build than the
one importing it.

## Updates

- **PWA** — a banner appears when a new version is deployed; choose
  **Reload** to switch to it. Dismissing keeps the current version until you
  reload or reopen.
- **Windows** — download the newer release and install it over the old one;
  your data is kept.
- **Android** — download the newer APK and install it over the old one; your
  data is kept. Do not uninstall the app first. If Android refuses the update,
  the signing key has changed: export a backup before uninstalling. This is
  expected once when moving from a build up to 0.3.0 to a release-key build.

Export a backup before updating if you want a safety net, especially before
switching between major versions.
