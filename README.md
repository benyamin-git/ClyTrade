![ClyTrade: local-first trade journal, portfolio tracker, price alerts and position calculator for Web PWA, Windows and Android](assets/readme-banner.png)

# ClyTrade

[![Latest release](https://img.shields.io/github/v/release/benyamin-git/ClyTrade?include_prereleases&label=release&style=flat-square)](https://github.com/benyamin-git/ClyTrade/releases)
[![Downloads](https://img.shields.io/github/downloads/benyamin-git/ClyTrade/total?style=flat-square)](https://github.com/benyamin-git/ClyTrade/releases)
[![License](https://img.shields.io/github/license/benyamin-git/ClyTrade?style=flat-square)](LICENSE)

[فارسی](README.fa.md)

ClyTrade is a local-first trading app: a trade journal, a spot portfolio tracker,
price alerts and a live position calculator in one place. It ships as an
installable PWA and as Windows and Android apps built with Tauri v2. Everything
runs on the device, with no account, server or subscription.

> **Status:** ClyTrade **0.13.16** is the current pre-1.0 release; v1.0.0 follows
> after final native/device verification. Release artifacts carry the version tag
> in their filenames; `v0.x` tags are published as pre-releases.

## Download

| Platform         | Download                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web (PWA)        | [![Open the PWA](https://img.shields.io/badge/Open-PWA-0550ae?logo=pwa&logoColor=white)](https://benyamin-git.github.io/ClyTrade/)                                                                                                                                                                                                                                                                                                 |
| Windows (64-bit) | [![Windows x64 EXE](https://img.shields.io/badge/EXE-Portable-0550ae?logo=windows&logoColor=white)](https://github.com/benyamin-git/ClyTrade/releases/download/v0.13.16/ClyTrade-v0.13.16-windows-x64.exe) [![Windows x64 installer](https://img.shields.io/badge/EXE-Installer-0969da?logo=windows&logoColor=white)](https://github.com/benyamin-git/ClyTrade/releases/download/v0.13.16/ClyTrade-v0.13.16-windows-x64-setup.exe) |
| Android          | [![Android universal APK](https://img.shields.io/badge/APK-Universal-2da44e?logo=android&logoColor=white)](https://github.com/benyamin-git/ClyTrade/releases/download/v0.13.16/ClyTrade-v0.13.16-android-universal.apk)                                                                                                                                                                                                            |

The PWA is the reference platform: it installs from Safari on iPhone and iPad,
and from Chrome or Edge on desktop. iOS is **PWA-only**; no native iOS build is
planned. Windows builds are unsigned, so SmartScreen warns on first run. Android
APKs are signed with ClyTrade's release key and install in place over an older
release-key build.

SHA-256 checksums are published in
[SHA256SUMS](https://github.com/benyamin-git/ClyTrade/releases/download/v0.13.16/SHA256SUMS).
Older prereleases remain on the
[releases page](https://github.com/benyamin-git/ClyTrade/releases).

## Screenshots

Captured with sample data. Desktop covers the Web PWA on computers and the
Windows app; Mobile covers the Android app and the PWA on phones. Both show the
Light, Dark, and OLED themes.

### Desktop

| Light                                                                                                                                                    | Dark                                                                                                                                                   | OLED                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ![Journal stats in the Light theme: net PnL, equity curve and risk metrics with the All timeframe selected](screenshots/desktop/journal-stats-light.png) | ![Journal stats in the Dark theme: net PnL, equity curve and risk metrics with the All timeframe selected](screenshots/desktop/journal-stats-dark.png) | ![Journal stats in the OLED theme: net PnL, equity curve and risk metrics with the All timeframe selected](screenshots/desktop/journal-stats-oled.png) |

### Mobile

| Light                                                                                                                                                                                 | Dark                                                                                                                                                                                | OLED                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="screenshots/mobile/journal-overview-light.png" width="240" alt="Journal overview on mobile in the Light theme: all-trades summary, status selector and recent trade cards"> | <img src="screenshots/mobile/journal-overview-dark.png" width="240" alt="Journal overview on mobile in the Dark theme: all-trades summary, status selector and recent trade cards"> | <img src="screenshots/mobile/journal-overview-oled.png" width="240" alt="Journal overview on mobile in the OLED theme: all-trades summary, status selector and recent trade cards"> |

## What's new in v0.13.16

- **Safer editing and syncing** — saving a trade edit no longer undoes a concurrent auto-close, manual closes cannot race auto-close, and live prices never overwrite a newer quote or land on the wrong symbol.
- **Sheets, setup and settings** — Android back closes stacked sheets correctly, unparseable settings text keeps stored values, and CoinGecko key and onboarding save failures no longer clobber newer input.
- **Alerts, market data and calculator** — Alert Rules shows only watchable trades, auto-mapping honors an explicit **None** choice and retries after provider changes, sorting is locale-aware A→Z, percent rules are capped with a repair migration for legacy data, and extreme inputs no longer produce non-finite metrics.
- **Accessibility and layout** — feed cards have contextual action names, the Sort button no longer squeezes section headings on narrow or Persian screens, long notes and chips wrap, and Portfolio Stats suggests live pricing only for crypto.
- **Docs and assets** — guides and README copy match current behavior, third-party notices are current, and README screenshots were refreshed with localized Persian samples.

See the [changelog](./CHANGELOG.md) for details.

## Features

- **Journal** — trades with derived net PnL, R multiples, per-trade stats and filterable equity curve/PnL charts; timestamps and stop/target validation; auto-close at the exact target or stop only for eligible open crypto trades; break-even-aware win-rate hints.
- **Portfolio** — holdings with blended cost basis, live or cost-based crypto prices, effective-price/staleness handling, unrealized PnL and allocation charts.
- **Alerts** — price and percent rules plus eligible open trade levels, single Timeline inbox with review cards, notes, 500-event history, truthful status, background monitoring on Android/Windows and platform-honest notifications.
- **Calculations** — one live Position Calculator for size, margin, RR, PnL and liquidation, per-side fees, win rate, expectancy, input → Preferences risk → 1/8-Kelly fallback chain, and liquidation-safe maximum leverage (rounds down to a multiple of 5 with 20% cushion).
- **Onboarding and Settings** — guided setup, shared appearance/preferences panels (including **Simplified numbers** display, on by default; storage, inputs and calculations keep full precision), explicit CoinGecko key save, Data Controls with v4 backup/restore, sample undo, local backup reminder and factory reset.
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

Download `ClyTrade-v0.13.16-windows-x64.exe` or
`ClyTrade-v0.13.16-windows-x64-setup.exe` from the
[releases page](https://github.com/benyamin-git/ClyTrade/releases). The build is
unsigned; SmartScreen warns about the unknown publisher on first run.

### Android

Download `ClyTrade-v0.13.16-android-universal.apk` from the
[releases page](https://github.com/benyamin-git/ClyTrade/releases) and open it.
Allow installation from your file manager or browser when Android asks. Newer
release-key APKs install in place without losing local data.

## Development

Requires Node 22.12 or newer (`nvm use` reads `.nvmrc`; Node 22 via nvm in
non-interactive shells).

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
non-matching version. Version bumps use `npm run version:set -- <version>` (with `--check`/`--dry-run`
support), which updates every manifest plus README and README.fa version
references and CHANGELOG links and requires a non-empty `CHANGELOG.md`
`## [<version>]` section. Each release also publishes a `SHA256SUMS` file next
to the downloads. See [`AGENTS.md`](./AGENTS.md) for architecture, native
signing and workflow details.

## Documentation

The in-app **Documentation** tab holds seven usage and formula guides in English
and Persian, with a Home overview and one subtab per guide. Its source lives in
`src/docs/**`. Product direction for pre-1.0 is preserved as a historical note
in [`masterplan.md`](./masterplan.md); current behavior is documented in the app
and README/AGENTS.

## Limitations and non-goals

- Not financial advice. ClyTrade does not place orders or connect to an exchange
  account; it only reads public price data when you enable that.
- Calculations are estimates. Exchange formulas, fees and funding rates can
  differ, so verify the numbers before acting on them.
- **Glass contrast:** in the Light theme, colored PnL and accent text on
  translucent glass can fall slightly below strict AA contrast. Turn **Glass
  effects** off in Settings → Themes for opaque surfaces and stronger contrast.
  Opaque controls use a 3:1 outline; browser zoom is intentionally locked in this
  release.
- The Windows build is unsigned. Android builds are signed with the release key.
  Verify downloads against the official GitHub release and its `SHA256SUMS` file.
- Each install has its own storage sandbox, so the PWA, Windows and Android
  builds do not share data. Move data with export and import.
- There is no cloud sync or account. iOS is PWA-only.

## AI-assisted development

ClyTrade is written almost entirely by AI. The maintainer directs the work, makes
the product decisions, reviews every change and runs the tests; the code and
documentation are AI-generated.

## License

Copyright (C) 2026 benyamin-git. ClyTrade is free software, licensed under the
**GNU General Public License v3.0**; see [`LICENSE`](./LICENSE) for the full
text. Third-party font and dependency notices are generated into
[`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) and shipped with the app.
They include full license texts for the listed JavaScript and Rust
dependencies and the declared Android runtime dependencies; Android transitive
dependency versions resolved by Gradle are covered by the Apache-2.0 text
rather than listed individually.
It is distributed without any warranty, without even the implied warranty of
merchantability or fitness for a particular purpose.
