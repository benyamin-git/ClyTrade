# ClyTrade

[![Latest release](https://img.shields.io/github/v/release/benyamin-git/ClyTrade?label=release&style=flat-square)](https://github.com/benyamin-git/ClyTrade/releases)
[![Downloads](https://img.shields.io/github/downloads/benyamin-git/ClyTrade/total?style=flat-square)](https://github.com/benyamin-git/ClyTrade/releases)
[![License](https://img.shields.io/github/license/benyamin-git/ClyTrade?style=flat-square)](LICENSE)

ClyTrade is a local-first trading app: a trade journal, a spot portfolio tracker,
price alerts and a live position calculator in one place. It ships as an
installable PWA and as Windows and Android apps built with Tauri v2. Everything
runs on the device, with no account, server or subscription.

> **Status:** ClyTrade **0.13.0** is the current pre-1.0 release; v1.0.0 follows
> after further polish. It includes the five-tab app (Journal, Portfolio,
> Alerts, Calculations, Settings), guided first-run onboarding, backups v4,
> reliable alerts and background monitoring, accessibility work, and the
> documentation refresh. Release artifacts carry the version tag in their
> filenames; `v0.x` tags are published as pre-releases.

## Download

| Platform         | Download                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Web (PWA)        | [![Open the PWA](https://img.shields.io/badge/Open-PWA-0550ae?logo=pwa&logoColor=white)](https://benyamin-git.github.io/ClyTrade/)                                                                                                                                                                                                                                                                                             |
| Windows (64-bit) | [![Windows x64 EXE](https://img.shields.io/badge/EXE-Portable-0550ae?logo=windows&logoColor=white)](https://github.com/benyamin-git/ClyTrade/releases/download/v0.13.0/ClyTrade-v0.13.0-windows-x64.exe) [![Windows x64 installer](https://img.shields.io/badge/EXE-Installer-0969da?logo=windows&logoColor=white)](https://github.com/benyamin-git/ClyTrade/releases/download/v0.13.0/ClyTrade-v0.13.0-windows-x64-setup.exe) |
| Android          | [![Android universal APK](https://img.shields.io/badge/APK-Universal-2da44e?logo=android&logoColor=white)](https://github.com/benyamin-git/ClyTrade/releases/download/v0.13.0/ClyTrade-v0.13.0-android-universal.apk)                                                                                                                                                                                                          |

The PWA is the reference platform: it installs from Safari on iPhone and iPad,
and from Chrome or Edge on desktop. iOS is **PWA-only**; no native iOS build is
planned. Windows builds are unsigned, so SmartScreen warns on first run. Android
APKs are signed with ClyTrade's release key and install in place over an older
release-key build. Windows and Android files live on the
[releases page](https://github.com/benyamin-git/ClyTrade/releases); each release
lists the portable EXE, the installer and the universal APK.

## Screenshots

### Desktop

Captured in the desktop layout with sample data and the Dark theme, at 1440×900.

| Journal stats                                                                            | Portfolio stats                                                                            |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| ![Journal stats — equity curve and PnL per trade](screenshots/desktop/journal-stats.png) | ![Portfolio stats — portfolio map and allocation](screenshots/desktop/portfolio-stats.png) |

| Journal overview                                                                                        | Calculations                                                                                                                         |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| ![Journal overview — all-time snapshot and carded trade list](screenshots/desktop/journal-overview.png) | ![Calculations — position sizing, margin, R/R, PnL and liquidation from one shared input form](screenshots/desktop/calculations.png) |

![Alerts — create a price or percent rule](screenshots/desktop/alerts.png)

![Settings — theme gallery with accents](screenshots/desktop/settings-themes.png)

## What's new in v0.13.0

- **First-run onboarding.** A five-step flow (Welcome, Appearance, Preferences, Data, Calculations) with live language/theme changes, shared Settings panels, sample/import choices, Skip setup and a reopen card in Preferences. Existing v0.12 installs see it once with stored preferences preserved.
- **Trustworthy alerts.** Stale cached prices are labeled instead of “Current”, status shows live/cache/no-checks/unmapped truthfully, rule/event notes appear everywhere, review refresh reports loading/success/cooldown/failure, and single-event deletes ask for confirmation.
- **Honest notifications by platform.** Desktop browsers use notification permission and Service Worker display with fallback; mobile browsers hide OS controls and use the Alerts Activity timeline as the inbox; Windows denied guidance points to Windows Settings; Android/Windows notification taps open Alerts; background monitoring is separate and waits for snapshot + native schedule success.
- **Safer data and backups.** Schema v4 backups include alert dedupe and appearance (theme, accent, font, glass), sample records carry backend `isSample` flags with undo/removal, merge keeps local preferences/appearance while replace is confirmed, and factory reset clears everything including onboarding state.
- **Sturdier journal, portfolio and calculator.** Risk fallback chain and unknown-fee behavior, blank defaults, timestamp-preserving edits, duration filters in days, auto-close eligibility, portfolio effective-price/staleness rules, explicit CoinGecko key save with feedback and inline validation.
- **Accessibility and shell.** Route titles/focus/announcements, skip link, lazy-route error boundary, modal stack with top-only Escape/Tab, portal drawer, named radiogroups, described hints, Markdown tables/code, opaque-mode 3:1 control borders, forced-colors focus outlines and a blocking multilingual/theme a11y matrix.
- **Hardened delivery.** CSP for PWA and Tauri, least-privilege SHA-pinned workflows with native/accessibility CI jobs, strict release artifact assertions, Dependabot, SECURITY.md, validated version bumps, and third-party notices for bundled fonts/dependencies.

Older changes are in [CHANGELOG.md](./CHANGELOG.md).

## Features

- **Journal** — trades with derived net PnL, R multiples, per-trade stats and filterable equity curve/PnL charts; timestamps and stop/target validation; auto-close at the exact target or stop only for eligible open crypto trades; break-even-aware win-rate hints.
- **Portfolio** — holdings with blended cost basis, manual or automatic crypto prices, effective-price/staleness handling, unrealized PnL and allocation charts.
- **Alerts** — price and percent rules plus eligible open trade levels, single Timeline inbox with review cards, notes, 500-event history, truthful status, background monitoring on Android/Windows and platform-honest notifications.
- **Calculations** — one live Position Calculator for size, margin, R/R, PnL and liquidation, per-side fees, win rate, expectancy, input → Preferences risk → 1/8-Kelly fallback chain, and liquidation-safe maximum leverage (rounds down to a multiple of 5 with 20% cushion).
- **Onboarding and Settings** — guided setup, shared appearance/preferences panels, explicit CoinGecko key save, Data Controls with v4 backup/restore, sample undo, local backup reminder and factory reset.
- **Local-first** — IndexedDB storage, JSON schema v4 export/import, no account or cloud. Optional Binance/CoinGecko price requests contact providers only while fetching prices; the optional key stays on-device, excluded from backups and gated in native snapshots by background monitoring.
- **Bilingual and themed** — English and Persian (right-to-left, Gregorian dates with Persian labels, Latin digits and LTR numeric inputs), Light/Dark/OLED, six accent palettes, App/System fonts and glass on/off.
- **Native wrappers** — Windows tray app (single-instance, 5-minute background timer) and Android app (WorkManager ~15 minutes), with shared frontend and notification taps routed to Alerts.

## Install

### Web

Open <https://benyamin-git.github.io/ClyTrade/>. On iPhone and iPad, use Safari:
**Share → Add to Home Screen**. The installed app runs standalone and offline.
Desktop browsers can enable foreground notifications when the app is open;
mobile browsers use the in-app Alerts Activity inbox instead.

### Windows

Download `ClyTrade-v0.13.0-windows-x64.exe` or
`ClyTrade-v0.13.0-windows-x64-setup.exe` from the
[releases page](https://github.com/benyamin-git/ClyTrade/releases). The build is
unsigned; SmartScreen warns about the unknown publisher on first run.

### Android

Download `ClyTrade-v0.13.0-android-universal.apk` from the
[releases page](https://github.com/benyamin-git/ClyTrade/releases) and open it.
Allow installation from your file manager or browser when Android asks. Newer
release-key APKs install in place without losing local data.

## Development

Requires Node 22.12 or newer (Node 22 via nvm in non-interactive shells).

```bash
npm install
npm run dev          # Vite on http://localhost:5173
npm run dev:lan      # 0.0.0.0:7401 (strict; PORT overrides)
./scripts/live.sh    # same server in the background (LIVE_SERVER_PORT overrides)
npm run build        # typecheck, production build and PWA service worker
npm test             # Vitest
npm run test:tz      # Asia/Tehran and America/New_York runs
npm run test:fixtures
npm run test:coverage
npm run typecheck
npm run lint
npm run format:check
npm run a11y         # local accessible matrix
npm run a11y:ci      # blocking multilingual/theme/glass matrix + onboarding
npm run test:rust    # cargo tests
npm run test:android # Android JVM tests
```

`npm run dev:lan` and `./scripts/live.sh` bind `0.0.0.0:7401` for phone or LAN
testing. `live.sh` logs to `/tmp/clytrade-liveserver.log` and writes its pid to
`/tmp/clytrade-liveserver.pid`.

Branch pushes run `ci.yml`: web checks (lint, typecheck, tests, timezones,
fixture drift, audits, formatting, build), Rust tests, Android JVM tests,
Windows `cargo check` and the accessibility matrix. A `v*` tag runs the single
consolidated `release.yml` workflow (preflight, shared checks, Windows/Android
builds, draft release and Pages build/deploy); no separate Pages workflow exists.
Manual dispatch is limited to tags/default branch and never publishes for a
non-matching version. Version bumps use `npm run version:set -- <version>` with
`--check`/`--dry-run` support. See [`AGENTS.md`](./AGENTS.md) for architecture,
native signing and workflow details.

## Documentation

The full user documentation is inside the app under **Settings →
Documentation**, with its source in `src/docs/**` in English and Persian. Product
direction for pre-1.0 is preserved as a historical note in
[`masterplan.md`](./masterplan.md); current behavior is documented in the app
and README/AGENTS.

## Limitations and non-goals

- Not financial advice. ClyTrade does not place orders or connect to an exchange
  account; it only reads public price data when you enable that.
- Calculations are estimates. Exchange formulas, fees and funding rates can
  differ, so verify the numbers before acting on them.
- **Glass contrast (M-39, known limitation):** light-theme semantic PnL/accent
  text on translucent glass can fall slightly below strict AA; glass colors/look
  are intentionally not retuned. Turn Glass effects off for opaque surfaces and
  stronger contrast. Opaque controls use a 3:1 outline; canvas/browser zoom is
  intentionally locked in this release (accepted H-12 exception).
- The Windows build is unsigned. Android builds are signed with the release key.
- Each install has its own storage sandbox, so the PWA, Windows and Android
  builds do not share data. Move data with export and import.
- There is no cloud sync or account. iOS is PWA-only.

## AI-assisted development

ClyTrade is written almost entirely by AI. The maintainer directs the work, makes
the product decisions, reviews every change and runs the tests; the code and
documentation are AI-generated. The same statement, with more detail, is in the
app under **Settings → Documentation → AI Usage**.

## License

Copyright (C) 2026 benyamin-git. ClyTrade is free software, licensed under the
**GNU General Public License v3.0**; see [`LICENSE`](./LICENSE) for the full
text. Third-party font and dependency notices are in
[`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) and shipped with the app.
It is distributed without any warranty, without even the implied warranty of
merchantability or fitness for a particular purpose.
