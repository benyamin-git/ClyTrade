# ClyTrade — Agent Notes

Local-first trading app: a PWA plus Windows and Android wrappers built with
Tauri v2. See `masterplan.md` for product direction.

Repository visibility: **public** (`benyamin-git/ClyTrade`). GitHub Actions
minutes are free, so offload builds, tests, lint/typecheck and
screenshots/a11y matrices to CI first per the global "offload first" rules;
local heavy runs need explicit approval.

## Commands

Node 22 is required (installed via nvm; `.nvmrc` pins 22). Prefix commands in non-interactive shells:

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"
```

| Command                                | Purpose                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                          | Vite dev server                                                                                                                                                           |
| `npm run dev:lan`                      | Vite dev server on `0.0.0.0:7401` (strict) for LAN/phone testing                                                                                                          |
| `./scripts/live.sh`                    | Background live server on `0.0.0.0:7401` (strict); `LIVE_SERVER_PORT` overrides, log `/tmp/clytrade-liveserver.log`, stop with `kill $(cat /tmp/clytrade-liveserver.pid)` |
| `npm run build`                        | Typecheck + production build + PWA service worker + `check-pwa-build` assertions                                                                                          |
| `npm run preview`                      | Serve the production build                                                                                                                                                |
| `npm run typecheck`                    | `tsc -b` across app and node configs                                                                                                                                      |
| `npm run lint`                         | ESLint (flat config)                                                                                                                                                      |
| `npm test`                             | Vitest run (jsdom, fake-indexeddb)                                                                                                                                        |
| `npm run format`                       | Prettier write                                                                                                                                                            |
| `npm run icons`                        | Regenerate PWA icons into `public/icons/`                                                                                                                                 |
| `npm run splash`                       | Regenerate Apple touch splash screens into `public/splash/`                                                                                                               |
| `npm run icons:native`                 | Regenerate Tauri/Android icons from `public/icons/icon-512.png`                                                                                                           |
| `npm run accents`                      | Regenerate accent palettes into `src/theme/accents.css`                                                                                                                   |
| `npm run notices`                      | Regenerate third-party notices with license texts for JS/Rust/declared Android deps                                                                                       |
| `npm run a11y`                         | Local axe matrix (routes × en/fa × themes × desktop/mobile × glass on/off + onboarding; `A11Y_URL` reuses a server)                                                       |
| `npm run a11y:ci`                      | Blocking accessibility gate used by CI (same matrix with forced-colors focus check)                                                                                       |
| `npm run test:tz`                      | Vitest under Asia/Tehran and America/New_York                                                                                                                             |
| `npm run test:shuffle`                 | Vitest in deterministic shuffled order (seed 1234)                                                                                                                        |
| `npm run test:fixtures`                | Verify shared evaluator fixtures have no drift                                                                                                                            |
| `npm run test:coverage`                | Vitest with coverage and global floors (T33)                                                                                                                              |
| `npm run test:rust`                    | Rust unit tests (`cargo test --manifest-path src-tauri/Cargo.toml`)                                                                                                       |
| `npm run test:android`                 | Android JVM unit tests (use in CI; local Android builds require owner approval)                                                                                           |
| `npm run screenshots`                  | Capture README screenshots in Light/Dark/OLED for English and Persian into `screenshots/` (`SCREENSHOTS_URL` reuses a running server)                                     |
| `npm run screenshots:install`          | Fetch the Chromium build Playwright needs (first run only)                                                                                                                |
| `npm run mockups`                      | Capture the v0.9 design-pass mockups into gitignored `screenshots/v0.9/`                                                                                                  |
| `npm run tauri:build`                  | Windows desktop build (needs Windows + Rust)                                                                                                                              |
| `npm run android:apk`                  | Android release APK (needs JDK 17, Android SDK/NDK, Rust)                                                                                                                 |
| `./scripts/android-signing.sh --setup` | Create/verify the Android release keystore and set the four GitHub secrets                                                                                                |
| `npm run version:set -- <version>`     | Bump manifests, README/README.fa version refs and CHANGELOG links; validate (`--check` / `--dry-run` supported)                                                           |
| `npm run checksums`                    | Write `SHA256SUMS` for the collected files in `release/`                                                                                                                  |

Verification before finishing goes through GitHub Actions CI (`.github/workflows/ci.yml`)
whenever feasible; local `npm run typecheck`, `npm run lint` and `npm test`
follow the global offload-first rule (public repo: CI first, laptop next,
local only with explicit approval and resource limits).

Full code review reports live in `docs/reviews/`; read the latest one before
large changes.

## Hard rules

- **Never modify `src/calculations/**` without explicit permission from the project
  owner** (`masterplan.md` §5). This includes adding imports of React, DOM, Dexie or
  anything else non-pure to those files.
- Calculations are pure functions. Invalid input returns `null`; they never throw.
- Every calculation module has a colocated `*.test.ts` with known values and invalid
  inputs. Keep the table-driven style.
- Do not add comments to code unless asked.
- Do not commit unless asked.
- User-facing text lives in `src/i18n/en.ts`; `fa.ts` must implement the same keys
  (enforced by TypeScript and by `dictionaries.test.ts`). Add both dictionaries
  when adding UI text. The sample journals and holdings take their strategies,
  notes and asset names from the `sampleData` dictionary section.
  `src/calculations/**` must never import `src/i18n`.
- Persian-specific behavior is deliberate: Latin digits, Gregorian dates with
  Persian month labels, left-to-right charts and a right-to-left layout. Numeric
  inputs use `dir="ltr"` with bidi isolation; the native date-input picker
  follows the browser/OS locale and direction even though values remain
  Gregorian; `src/i18n/fa.ts` must implement every `en.ts` key (checked by
  `dictionaries.test.ts`).
- Documentation bodies live at `src/docs/{en,fa}/general/<slug>.md` (flat:
  filename is the slug; complete for `en` and `fa`; a missing file falls back to
  English, and `src/docs/registry.test.ts` asserts every registered guide ships
  a distinct Persian body with matching heading and display-math counts, so add
  both when adding a guide). Registry titles, summaries and groups live in the
  i18n dictionaries, not in the markdown; fenced and inline code render
  `dir="ltr"`; display math from `remark-math` + `rehype-katex` renders
  `dir="ltr"` and scales down to fit narrow viewports without horizontal
  scrolling; root-relative `/documentation/<slug>` links navigate same-tab
  through React Router and external links open a new tab with
  `noopener noreferrer`.
- The app mark is `public/logo.svg` (pure white on pure black); the favicon,
  PWA icons and splash screens all render from it.
- Never hand-edit generated files (`public/icons/`, `public/splash/`,
  `src/theme/accents.css`, `THIRD_PARTY_NOTICES.md`,
  `public/third-party-notices.txt`). Regenerate them with `npm run icons` /
  `npm run splash` / `npm run accents` / `npm run notices`. Accent ids and labels live in
  `src/theme/accents.ts` and must stay in sync with the seed table in
  `scripts/generate-accents.mjs`; a test fails if the generated CSS drifts.
  The light blue `primary-surface` is pinned to the house `#ecf4ff` in the
  generator's `FEATURE_OVERRIDES` because the documented light ×.10 OKLCH rule
  clips it to `#eff4fb`; the other five accents stay on the rule.
  Splash device sizes live in `src/pwa/splash-screens.json`; the generator writes
  both orientations, the Vite plugin injects the `apple-touch-startup-image`
  links, and a test fails if an image is missing.
- `screenshots/desktop/**`, `screenshots/mobile/**` and `screenshots/fa/**` are
  generated but committed for README.md and README.fa.md. Never hand-edit the
  PNGs; regenerate them with `npm run screenshots` after UI changes that affect
  the captured pages (desktop: Journal stats with All, mobile: Journal overview,
  Light/Dark/OLED, English and Persian). The `screenshots/v0.9/` mockup set is
  local and gitignored.
- `assets/readme-banner.png` and `assets/social-preview.png` are the GitHub
  presentation assets: the README banner (1760×320, displayed at 880×160) and
  the GitHub social preview card (1280×640, uploaded manually through the
  repository settings because GitHub has no API for it).
- Never hand-edit generated native files: `src-tauri/icons/**` (regenerate with
  `npm run icons:native`) and the generated parts of `src-tauri/gen/android/**`
  listed in its own `.gitignore`. `gen/android` is a committed Tauri project and
  may be customized, so keep such edits minimal and documented here. The release
  build type signs with the release keystore supplied through CI secrets and
  falls back to the debug keystore when those secrets are absent, which keeps
  local builds working. Current customizations: `app/build.gradle.kts` reads the
  signing values from the environment and selects the release signing config
  when they are present; `MainActivity.kt` keeps `enableEdgeToEdge()`, seeds
  the system bar icon contrast from the current `uiMode` so it is correct before
  the web app loads, adds the `ClyTradeNative.setDarkTheme` JS bridge that
  syncs the Android status and navigation bar icon colors with the in-app theme
  (see `syncNativeSystemBar` in `src/theme/theme.ts`), and the
  `ClyTradeNative.openNotificationSettings` bridge that opens the app's
  notification settings when the system will not show the permission prompt
  again; `lib.rs` exposes the matching `open_notification_settings` command for
  iOS through `UIApplicationOpenSettingsURLString`; `MarketWorker.kt`
  schedules the `clytrade-market-poll` unique periodic work every 15 minutes with
  a connected-network constraint and cancels it when background monitoring is
  off, while `MarketSnapshot.kt`, `MarketApi.kt`, `MarketEvaluator.kt`,
  `MarketRuleState.kt` and `MarketQueue.kt` implement the native side of the
  background contract; `MarketNotifications.kt` owns the `clytrade_alerts`
  channel, posts one grouped alert per worker poll when new events are queued,
  and opens `MainActivity` with `open_alerts`, which the `consumePendingRoute`
  bridge maps to `/alerts/overview`; `res/drawable/ic_stat_clytrade.xml` is its
  monochrome small icon;
  `AndroidManifest.xml` declares `POST_NOTIFICATIONS`, sets
  `android:allowBackup="false"` and points `android:dataExtractionRules` at
  `res/xml/data_extraction_rules.xml`, which excludes every backup domain from
  cloud backup and device-to-device transfer so the local-first database cannot
  leave the device; the unused `FileProvider` (`file_paths.xml`) and the
  template `activity_main.xml` layout were deliberately removed;
  `app/proguard-rules.pro` keeps `@android.webkit.JavascriptInterface` methods
  so the bridge survives release minification;
  `scripts/patch-android-icons.mjs` patches the adaptive launcher background to
  black with an 18dp foreground inset in both `src-tauri/gen/android/.../res`
  and the `src-tauri/icons/android` source tree after `tauri icon`, and removes
  the unused template drawables/colors; `generate-icons.mjs` keeps the mark
  inside the maskable safe zone.
- Releases: the version lives in `package.json`; `src-tauri/tauri.conf.json`
  reads it from there and Tauri derives the Android `versionCode`. Add the
  `CHANGELOG.md` `## [<version>]` section (non-empty), run
  `npm run version:set -- <version>` (updates manifests, README/README.fa version
  refs and CHANGELOG links; refresh README "What's new" highlights for the
  release), then
  tag `v<version>` from the main checkout. The version
  script validates every manifest (`package.json`, `package-lock.json`,
  `Cargo.toml`, `Cargo.lock`), README/README.fa artifact links and the changelog section,
  and supports `--check`/`--dry-run`; release artifact names are produced
  strictly by `scripts/collect-artifacts.mjs` and carry the tag
  (`ClyTrade-v<version>-...`); do not rename builds by hand. Release preflight
  checks the changelog entry early; the release job publishes `SHA256SUMS`
  alongside the three native artifacts, and the draft release body requires the
  matching non-empty `CHANGELOG.md` section and links the badge download table
  plus checksums; release notes/artifact assertions fail rather than silently
  falling back.
- Workflows: branch pushes run `.github/workflows/ci.yml` (web checks, timezone
  and fixture checks, production/audit gates, Rust tests, Android JVM tests,
  Windows `cargo check`, accessibility matrix). A `v*` tag runs the single
  consolidated `.github/workflows/release.yml`: preflight tag/version check,
  shared CI checks once, native builds, strict artifact verification, draft
  release and Pages build/deploy (`VITE_BASE=/ClyTrade/`, base belongs in the
  workflow, never `vite.config.ts`). the old separate Pages workflow was removed. Manual dispatch is
  restricted to version tags or the default branch; non-tag/mismatched runs do
  not publish. Actions are SHA-pinned with least-privilege per-job permissions,
  checkout credentials are not persisted, and Node setup/npm ci live in
  `.github/actions/setup/action.yml`. Dependabot covers npm, GitHub Actions,
  Cargo and Gradle; `SECURITY.md` documents private reporting.
- Android release signing uses four repository secrets:
  `ANDROID_KEYSTORE_BASE64` (the base64-encoded PKCS#12 keystore),
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`.
  CI decodes the keystore into `$RUNNER_TEMP`, fails if any secret is missing,
  and passes the path and passwords to Gradle. PKCS#12 keystores use one
  password, so set `ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_PASSWORD` to the
  same value. Run `./scripts/android-signing.sh --setup` once; it prompts for
  the password, creates `~/clytrade-signing/clytrade-release.keystore`, and
  sets the four secrets. Use `--verify` to check an existing keystore without
  changing secrets. The manual equivalent is:

  ```bash
  mkdir -p ~/clytrade-signing
  keytool -genkeypair -v -keystore ~/clytrade-signing/clytrade-release.keystore \
    -alias clytrade -keyalg RSA -keysize 4096 -validity 10000 -storetype PKCS12 \
    -dname "CN=ClyTrade"
  base64 -w0 ~/clytrade-signing/clytrade-release.keystore \
    > ~/clytrade-signing/clytrade-release.keystore.b64
  gh secret set ANDROID_KEYSTORE_BASE64 \
    < ~/clytrade-signing/clytrade-release.keystore.b64
  gh secret set ANDROID_KEYSTORE_PASSWORD
  gh secret set ANDROID_KEY_ALIAS --body clytrade
  gh secret set ANDROID_KEY_PASSWORD
  ```

  Back up `~/clytrade-signing` and both passwords outside the repository. Losing
  them means future APKs cannot update installed apps. Never commit the keystore;
  the root and Android `.gitignore` files ignore `*.jks`, `*.keystore` and
  `*.keystore.b64`.

## Architecture

| Layer         | Location            | Notes                                                                                                 |
| ------------- | ------------------- | ----------------------------------------------------------------------------------------------------- |
| App shell     | `src/app/`          | Router (hash), providers, top bar, drawer, subtab bar, update banner                                  |
| Features      | `src/features/`     | UI + application logic per tab (`journal`, `portfolio`, `alerts`, `calculations`, `docs`, `settings`) |
| Calculations  | `src/calculations/` | Pure, protected math layer                                                                            |
| Data          | `src/data/`         | Dexie schema (v5), zod models incl. `market.ts` and `price.ts`, repositories, backup                  |
| Market        | `src/market/`       | Price providers, shared scheduler and cache, alert evaluation and native bridge                       |
| Design system | `src/ui/`           | Primitives and layout components                                                                      |
| Theme         | `src/theme/`        | MD3 CSS-variable tokens, theme switching and generated accent palettes                                |
| Localization  | `src/i18n/`         | Typed `en`/`fa` dictionaries, locale detection, formatting context and provider                       |
| Docs          | `src/docs/`         | Markdown + registry rendered in the Documentation tab (KaTeX math, React Router links)                |
| Native shell  | `src-tauri/`        | Tauri v2 config, Rust entry point and the committed Android project                                   |

Rules of dependency: features may import `ui`, `data`, `market`, `lib`, `theme`,
`calculations`.
`calculations` imports nothing except its own `types.ts` and `src/lib` helpers.
`market` may import `data` and `lib`; it must not import `features`, `ui` or
`i18n` (the caller passes notification text in).
`ui` imports nothing from `features`.
`src/i18n` may import `src/lib`; `src/lib` must never import `src/i18n` (calculations
depends on `lib`). Features, UI, theme and app layers may import `src/i18n`.

Dexie schema v5 is a repair migration that clamps legacy percent rules above
1000% (disabling them) and removes invalid percent rules, keeping the v4
`alertDedupe` table beside `priceCache`, `marketSymbols`, `priceAlerts` and
`alertEvents`. `priceCache` and `marketSymbols` are ephemeral and excluded from
backups; rules, events, dedupe claims, settings and records are backed up, and
the backup schema stays v4 (carrying `alertDedupe` and `ui` appearance).
`alertEvents` is pruned to the newest 500 after both foreground evaluation and
background import. Sample records carry backend `isSample` flags (no visible
tags), stay samples through edits, use live pricing in the Portfolio when
mapped (sample USDT is Crypto with live pricing off), are excluded from alerts
and background watching, and can be removed persistently or undone from the
landing banner.

## Calculations page

The Calculations tab is one live page (`CalculatorPage`, the canonical calculator) with an Inputs card and a Results card; the registry has one entry, so `SubTabBar` hides itself. Inputs live in an in-memory module store (`logic/calculatorInputs.ts`): they survive tab navigation, clear on a full reload, and Clear resets to current Preferences fee/maintenance defaults with Risk blank. Fresh/upgraded Preferences keep blank account size and risk per trade allowed; fee per side and maintenance margin are prefilled until the store is touched. Risk resolution is explicit input → Preferences risk per trade × account size → one-eighth Kelly when win rate and RR exist, with source shown; a blank fee hides fee-dependent results with a hint; leverage stays blank and falls back to calculated maximum. The math is pure and lives in `logic/positionCalculator.ts`; fees are per side on entry and exit, recommended risk is one-eighth Kelly, and maximum leverage is the highest multiple of 5 keeping isolated liquidation 20% beyond the stop, warning when manual leverage liquidates first. Preferences **Include fees in risk** controls the Journal R denominator for both closed and open trade cards. Do not move this math into `src/calculations/**` without owner approval.

## Market data and background

- `src/market/` owns the provider adapters, symbol resolution, the shared
  scheduler and cache, the pure evaluator and the native bridge. Nothing in
  `src/calculations/**` may import it.
- Automatic mapping (`useSymbolMappingSync`) resolves a cross-provider tie with
  `pickAutoCandidate` — the exact-base Binance USDT pair, else the best-ranked
  CoinGecko coin. Forms use `pickPreferredCandidate` and leave the choice to the
  user; choosing **None** in the symbol picker persists `mappingOptOut` so
  automatic mapping skips the record until a mapping is chosen or the symbol or
  market changes. Choosing a symbol while the market is Unspecified records it as
  crypto (and turns live pricing on for assets). Portfolio holdings never take a
  manual current price: live pricing tracks a fresh quote; otherwise the holding
  uses its stored live price when present (shown with a stale badge), else it is
  valued at its average cost.
- One ref-counted scheduler exists per provider choice plus CoinGecko key within
  a browser tab, shared by screens/forms in that tab. Scheduler state, in-flight
  requests and token buckets are per-tab; only the IndexedDB price cache is
  shared, and docs must not claim cross-tab budget sharing. TTLs: list pages and
  the foreground timer 5 minutes, detail forms 30 seconds, manual refresh a
  60-second cooldown (consumed only on success). Budgets: Binance 60 requests
  and 1,200 weight per minute, CoinGecko 6 requests per minute keyless or 30 per
  minute with a key (2-second spacing); monthly CoinGecko usage stores separate
  web and native counters and merges native count exactly. Equivalent provider
  IDs fan out to all matching ref keys. The stale threshold is `STALE_MS` (15
  minutes) in `src/market/types.ts`; import it, never duplicate it.
- Background contract v2: the webview owns Dexie; native code only reads
  `background-snapshot.json` and appends to `background-events.json` in the app
  data directory. `buildBackgroundSnapshot` publishes protocol version 2 with
  generation, quota (current UTC month + web-only CoinGecko count + limit),
  locale, notification template v2 (`title`, `fallbackTitle`, `body`, `item`,
  `itemNote`, `more`, localized kinds), `STALE_MS`, open non-sample trades with
  `configKey`, active non-sample rules with `ruleUpdatedAt`, and `coingeckoKey`
  only while background monitoring is on. `useBackgroundSync` requires
  preferences ready, debounces normal writes, flushes on hide/pagehide/before
  enabling monitoring or resolving Windows close, imports and acknowledges only
  the event IDs read (new concurrent hits survive), reads native background
  status and merges exact native usage, and resets native state/queue on data
  generation changes. Native engines recheck foreground after fetch,
  persist durable rule/trade state and a separate quota file not invalidated by
  generation, ignore stale generations, and apply combined web+native quota.
  A queued close applies only when the hit is under 24 hours old and direction,
  target/stop/config and status still match; otherwise it becomes a `conflict`
  review event. Taps on Windows and Android route to `/alerts/overview`;
  foreground/mobile notification scope and separate foreground-notification vs
  background-monitoring controls are required UX.
- Windows: `src-tauri/src/background.rs` runs a Rust timer every 5 minutes while
  the app is tray-resident and skips a poll while the main window is visible;
  `src-tauri/src/tray.rs` owns the tray menu and the close decision
  (`unset`/`tray`/`quit` from the snapshot), `lib.rs` wires the close prompt, and
  `src-tauri/src/notifications.rs` posts grouped foreground/background toasts
  through notify-rust, checks Windows notification settings for permission
  state, and emits `notification-route` for `/alerts/overview`; foreground taps
  use `show_foreground_notification` and `notification_permission_state`.
  `tauri-plugin-notification` stays matched at JS/Rust 2.8.1 and is used for
  non-Windows native permission/action listeners. Android `onNewIntent`
  dispatches `clytrade:notification-route` for immediate foreground routing
  while `consumePendingRoute` remains the cold-start fallback.
- Android: `MarketWorker` schedules unique periodic work every 15 minutes with a
  connected-network constraint and is cancelled when background monitoring is
  off. `MarketSnapshot`, `MarketApi`, `MarketEvaluator`, `MarketRuleState` and
  `MarketQueue` implement the snapshot/queue contract and persist rule state
  between runs. The webview remains authoritative: queued hits are revalidated on
  import.
- PWA: no background mode. The foreground timer runs only while the document is
  visible, and the background card in the Alerts status details says so.

### Alerts page

- `AlertsPage` renders a compact `AlertStatusLine` (truthful live/cache/stale/no-checks/error health, provider, last/next refresh, unmapped count) and opens a details sheet with `AlertStatusStrip`, the separate `AlertNotificationsCard` ("Alert notifications (while app is open)") and `BackgroundMonitoringCard`. The sheet is the only place for monthly usage and background controls; foreground notifications and background monitoring are separate actions.
- Active rules render above Activity as a single-column list of feed cards; open trade rows appear only for watchable (open, crypto, mapped, non-sample, with a target or stop) trades; cached quotes older than `STALE_MS` are labeled `Stale · last known` and hide misleading distance. Saved rule notes show on rule cards. Activity controls share one labelled filter row (`Status` scope plus `Event type`), and `AlertActivity` is the single timeline. It opens on `Needs review` when loaded events contain a review event, otherwise on `All`; the choice is initial and not forced again. Review events render as `AlertReviewItem` warning cards with actions and per-event delete confirmation; other events render as `AlertHistoryRow`. Event notes are snapshotted into history/review/notifications. `Mark all read` stays in the header, and `Clear history` is a subordinate text action with confirmation; single-event deletion also confirms and keeps dedupe claims.
- Platform notification scope (D17): desktop browsers use permission + ServiceWorker `showNotification` with Notification fallback and failure surfacing; mobile browsers/PWAs hide OS notification controls and explain that Alerts Activity/review is the in-app inbox; Windows denied copy points to Windows Settings (never browser-site guidance); Android/iOS native flows remain. Background monitoring toggle awaits snapshot + native schedule success and rolls back with an error on failure.
- `logic/status.ts` owns the provider and error labels; `logic/alertActivity.ts`
  owns review detection and activity filtering. `AlertHistory`,
  `AlertReviewList` and `logic/alertHistory.ts` are gone — do not reintroduce a
  separate history list.

## Onboarding and data lifecycle

- `src/features/onboarding/state.ts` stores device-local completion in `localStorage['clytrade.onboarding.v1']` (`isOnboardingComplete`, `completeOnboarding`, `resetOnboarding`, `subscribeOnboardingState`); backups never contain this flag.
- `OnboardingProvider` owns `mode: 'first-run' | 'reopen' | null`, `reopen`, `finish`, `skip`; first-run/upgrade calls the AppRoot callback to navigate to `DEFAULT_CALCULATOR_PATH`. `OnboardingGate` waits for preferences `ready` while incomplete (neutral loading, no app flash), renders the full-screen five-step `OnboardingFlow` (Welcome → Appearance → Preferences → Data → Calculations) for incomplete installs, and overlays the flow for reopen while keeping the app runtime mounted and inert/aria-hidden behind it.
- Shared `AppearanceSettings` and `PreferencesSettingsCards` panels are used by Themes/Preferences and onboarding. Preferences Continue is disabled with inline validation; Windows close row only on Windows. Welcome and Interface language changes apply live via `SettingsI18nBridge`.
- Data step: fresh/empty defaults to **Start fresh**, existing data defaults to **Keep current data**; samples load/refresh only samples and show the landing Undo banner; import validates via `readBackupFile` size/shape checks. Empty-DB import behaves as replace and restores backup settings/appearance; existing-data import offers Merge (records only, keeps local pref/appearance) or Replace after confirmation (replaces and restores settings/appearance). Finish applies data transactionally; failures keep the flow on Data with a localized error. Skip keeps live changes and applies no data action.
- Preferences Setup card (`Run setup again`) invokes `reopen()`; finish/skip closes the overlay back to Preferences. Full factory reset clears all data, appearance, language mirror, caches, alert/dedupe, last backup timestamp, native background state and completion (re-triggering onboarding); Replace restore does not reset onboarding.
- Backup schema v4 includes `alertDedupe` and `ui` (theme, accent, font, glass, followsSystem). Local-only keys (`LAST_EXPORT_KEY`, data generation, onboarding flag, etc.) are excluded/kept through merge/replace; merge excludes the local `preferences` row; replace requires confirmation in Data Controls and onboarding. Samples carry backend `isSample` and stay samples through edits; removal/undo is available in Data Controls and landing banner.
- User-facing docs live in `src/docs/{en,fa}/general/<slug>.md`; every registered slug has distinct complete bodies; see `src/docs/registry.test.ts` and `src/docs/content.test.ts`.

## Accessibility and testing

- Primitive a11y floor: `SegmentedControl` requires `ariaLabel`/`ariaLabelledBy`; `RangeField`/`MultiSelectField` forward `aria-describedby`; `Field` documents render-prop describedBy; opaque mode (`data-glass='off'`) maps `--app-color-control-outline` to theme `--app-control-outline` with ≥3:1 contrast against opaque rungs while glass-on keeps `outline-variant`; `contrast.test.ts` asserts ratios, the unchanged glass token baseline, per-accent pool tokens and body-text contrast across accents × themes. `src/calculations/**` and glass token values/look are protected exceptions; H-12 zoom lock stays.
- Shell: route changes update localized `document.title`, focus main and announce route in a live region (not initial load); skip link first; lazy route errors show a localized `role=alert` boundary with Reload/Go to Calculations; Suspense fallback is `role=status aria-busy`; modal stack ensures only the top sheet handles Escape/Tab and lower sheets are inert/aria-hidden; Sheets push a history guard so the mobile back gesture closes the top sheet instead of navigating back; NavDrawer is a portal modal dialog and app root is inert; Windows close prompt flushes snapshot/preference then invokes native resolve, rolls back settings/snapshot and shows an inline alert on failure with Cancel.
- Forced colors restore 2px `Highlight` outlines for inputs/selects/buttons (`@layer utilities`); Markdown renders GFM tables in overflow wrappers (numeric tables LTR), block code once inside `<pre><code>`, strips duplicate leading doc title; KaTeX inline/display math keeps MathML, display math is `dir="ltr"` and scales to fit without scrolling; NumberField/DateField values are `dir="ltr"`; CollapsibleSection omits dangling `aria-controls` and syncs `autoOpen`.
- Enter/Next field navigation runs through `focusNextFieldOnEnter` in `src/ui/components/enterNextField.ts`, attached to multi-field containers (calculator, Preferences/onboarding, Trade/Asset/AlertRule forms, FilterSheet); single-line `TextField` and `NumberField` inputs set `enterKeyHint="next"`.
- `npm run a11y:ci` runs full axe WCAG 2.x A/AA rules (serious/critical/moderate) across all main routes/overlays × en/fa × Light/Dark/OLED × desktop/mobile × glass on/off, seeds onboarding complete for route runs, audits fresh onboarding separately, and includes a real Playwright forced-colors focus check. Allowlist is narrow: accepted H-12 `meta-viewport` (`meta[name="viewport"]`) and, only for glass-on light theme, documented M-39 glass colour contrast classes. Glass-off full contrast must pass with no color-contrast exclusions.
- Tests: `npm test`, `npm run test:tz`, `npm run test:shuffle`, `npm run test:fixtures`, `npm run test:coverage`; native scripts `npm run test:rust` and `npm run test:android` (local Android/Gradle or emulator work requires explicit owner approval per global rules; CI runs them on ubuntu/windows). Release/artifact script tests live in `scripts/*.test.mjs` and workflow static tests in `src/app/workflows.test.ts`.
- The historical 2026-12-15 readiness plan (`docs/superpowers/plans/2026-12-15-v1.0.0-readiness.md`) records the original deferred Low/Polish backlog. Several items were pulled forward and shipped in v0.13.5 (L-01/L-02, L-06/L-07/L-10, L-46, L-53, P-01, P-05 checksums, P-06 icon-script drift and other audit fixes); remaining deferred polish (e.g. L-04/L-05/L-08/L-09, L-13, L-48, L-58, L-64 JS splitting, L-65 pool tuning) stays post-1.0 — do not fold it into v1.0 work accidentally.

## Design

- Direction: Full — Light/Dark/OLED, six accents, app or system font
- Palette: skill `design` — house pure-grey neutrals (retinted 2026-12-13),
  independent of the accent, six accents, default blue;
  `primary-surface`/`primary-line` mark the accent feature panel and the picker
  cards
- Themes: Light / Dark / OLED; first run follows prefers-color-scheme; OLED opt-in
- Type: JetBrains Mono Variable (Latin) + Vazirmatn Variable (Persian), with an
  App font / System font setting in Settings → Themes and system fallbacks
- Numerals: Latin digits (fa-IR-u-nu-latn)
- Display: **Simplified numbers** preference (Preferences → Display, default on)
  shows prices, amounts and position sizes with up to four significant digits
  and no unnecessary cents or trailing zeros; display-only, while stored values,
  inputs and calculations keep full precision, and turning it off restores
  detailed formatting
- Density: 48px mobile / 64px desktop top bar, 36px table rows, 56/64px grouped
  rows, 40px desktop controls / 48px touch targets
- Lists: trades, holdings, alert rules and alert activity are feed cards;
  settings are grouped panels. Portfolio holding cards put the identity row
  with edit/delete actions at the end, Value + PnL on their own full-width
  line, Quantity / Avg cost / Current price / Allocation as a full-width 2×2
  grid on mobile (4 across on desktop) and full-width notes (approved
  2026-12-21; mockups in `docs/mockups/portfolio-card.html`). Journal trade
  cards use the same structure: symbol + status/metadata and edit/delete in the
  identity header row, net PnL + R multiple on their own full-width line for
  both open and closed trades (open trades use the live current price when
  available, otherwise —), the Entry / Exit (closed) or Current price (open) /
  Target / Stop / Size / Fees grid with direction-adjusted moves next to
  current price and exit, full width, and full-width strategy, tags and notes.
- Glass: on — app-wide Quill quiet-field backdrop (one centered accent pool
  using the active accent's theme primary at the fixed per-theme alphas —
  Light .32/.15, Dark .141/.05, OLED .09/.032 — with default blue reproducing
  the calibrated values; a circular vignette) mounted behind the whole shell,
  so the chrome frosts it too;
  `glass-panel` on
  the top bar, section tabs, page cards (the `Card` default), page summary
  panels (journal snapshot, journal and portfolio stats summaries, alerts
  review, calculator results, docs featured), every sheet and dialog (the
  filter sheet, trade/asset/rule forms, confirmations, the Windows close
  prompt) and the navigation drawer, whose labels use `on-surface` so they stay
  legible over whatever sits behind the scrim; `glass-sub` on feed cards,
  holdings, alert rows, rule cards, doc groups, the themes accent panel and the
  journal/portfolio stats analytics cards; `glass-tint` on separated options,
  chips, tonal buttons, count/status badges, icon tiles and the calculator
  result tiles; `glass-track` on the pill segmented track and `glass-field` on
  every input, in Light, Dark and OLED, both using the `glass-sub` fill, sheen,
  hairline edge and lift so controls read as the same material as the feed
  cards; the quiet field carries a static 3–4% grain (`.glass-backdrop-noise`,
  an SVG turbulence tile) so the pool's 1-level gradient bands read smooth; the
  top bar and section tabs float over the scrolling page as one frosted glass
  material (`glass-chrome`, `--app-glass-chrome`: .64 white Light, .68 `#141414`
  Dark, .68 black OLED, plus blur and sheen), with page content offset by the
  chrome height and viewport scrollbar tracks inset below the chrome; stacked
  bars are separated only by a 1px `outline-soft` border under the top bar and
  the chrome stack (`.glass-chrome-stack`) casts one `--app-glass-chrome-lift`
  onto the page, while solid fallbacks restore the 1px divider under the last
  bar; content blurs past underneath while titles and tabs stay readable;
  recipe `glass` copied from ClyTrade v0.13.7;
  approved 2026-12-19. One blur recipe (panels, cards,
  chrome, sheets); every inner surface — controls, chips, rows — is fill and
  sheen only and never a second blur, so glass never nests a second frost;
  switches, theme preview tiles, code blocks, chart tooltips, table headers and
  chart data marks stay solid; form selects are a custom portal-rendered
  combobox (`SelectField`, using `glass-panel glass-menu`) rather than native
  `<select>`, so tests pick options with `chooseOption` from
  `src/test/chooseOption.ts`; solid fallback without `backdrop-filter` or under
  `prefers-reduced-transparency`; can be switched off in Settings → Themes for
  the pre-glass opaque surfaces
- Departures: selection cards (theme, accent, font and import-mode pickers) use a
  `primary-surface` background, 1px `primary-line` border and a check icon
  instead of a solid `primary` fill, to preserve the live theme/accent preview;
  ordinary selected controls (tabs, nav, segmented and multi-select controls)
  still fill `primary`/`on-primary`. Form labels keep the uppercase `type-label`
  role (12px, 500, `.14em`) as a compact form style; Persian drops tracking and
  uppercase through `--app-label-*`. Destructive buttons use the MD3
  `error-container`/`on-error-container` pair rather than the house `loss` role.
  The journal long/short toggle fills `profit`/`loss`; vivid profit/loss tones
  replace the house status colors; Ban 2 (glass surfaces) — approved app-wide,
  including the first light-theme glass calibration and neutral glass heroes
  instead of `primary-surface` feature panels
- Opaque-mode control borders use `--app-control-outline` only when `data-glass='off'`; glass-on keeps `outline-variant`. **M-39 glass contrast is a documented known limitation**: light-theme semantic PnL/accent text on translucent glass can fall slightly below AA; glass tokens/look are intentionally untouched. H-12 zoom lock remains accepted. The limitation and opaque-mode guidance live in `README.md`/`README.fa.md` under Limitations and in `src/theme/contrast.test.ts`, which asserts token ratios, the unchanged glass token baseline, per-accent pool tokens and body-text contrast across accents × themes.
- Font roles: keep sizes and weights consistent across similar UI parts
  app-wide (selection cards, option rows, controls, labels, buttons and
  headings); reuse the existing role weight instead of introducing a new one
  for a comparable element.
- Approved: 2026-10-08; v0.9 house-style pass 2026-12-04; app-wide glass
  2026-12-12; stats analytics tint and App/System font 2026-12-12; glass off
  switch and light/OLED field calibration 2026-12-12; glass chrome, cards and
  filter sheet 2026-12-12; full glass coverage (sheets, fields, tints)
  2026-12-12; house pure-grey retint, selection-card exception and audit fixes
  2026-12-13; backdrop grain and frosted chrome divider 2026-12-14; glass
  top bars float over content, lighter light-theme glass fills, custom glass
  select popover, soft chrome bottom fade and lift 2026-12-15; Quill centered
  cool-pool backdrop 2026-12-15; black OLED chrome 2026-12-15; uniform stacked
  chrome 2026-12-15; light/OLED backdrop gradient balance 2026-12-17;
  accent-driven glass backdrop pool 2026-12-19

## Conventions

- TypeScript strict, `noUncheckedIndexedAccess`, no `exactOptionalPropertyTypes`
  (React props friction).
- Tailwind v4 with MD3 color roles mapped in `src/theme/tokens.css`. Use semantic
  utilities (`bg-surface-container`, `text-on-surface-variant`) — never raw hex.
- Density: 40px controls and 36px table rows on desktop, 48px targets under `pointer: coarse`, 64px top bar, 48px subtab bar. Sizes live as tokens in `src/theme/tokens.css` and are exposed as Tailwind spacing aliases.
- Pages scroll vertically when content needs it; long lists and tables scroll
  inside their own region so surrounding controls stay put. The document
  viewport is locked (`html, body { overflow: hidden; overscroll-behavior: none }`)
  and app scroll regions use `overscroll-none` (page scrollers also clip x), so
  trackpad gestures cannot overscroll or pan the shell past its bounds.
- Base styles belong inside `@layer base` in `src/styles/global.css`. Never add
  unlayered CSS rules: unlayered rules beat every Tailwind utility and silently
  break padding, button backgrounds and link colors.
- Navigation is registry-driven: the Calculations tab currently has one registry
  entry in `src/features/calculations/registry.ts`, so its subtab bar is hidden.
  The Documentation tab builds its subtabs from `DOCS` in `src/docs/registry.ts`:
  seven guides in Start here / Trading tools / Reference stored flat at
  `src/docs/{en,fa}/general/<slug>.md`; Home (`/documentation/home`) features
  Trading Concepts & Terminology and lists the rest as grouped cards, and each
  guide has its own subtab at `/documentation/<slug>` rendered as plain
  scrollable Markdown (`ViewportPage tabIndex={0}`, no glass card). Markdown
  renders formulas with KaTeX (`remark-math` + `rehype-katex`): display math is
  `dir="ltr"` and scales down to fit the available width instead of scrolling
  horizontally, and root-relative `/documentation/<slug>` links use same-tab
  React Router links. `HelpButton` navigates to it. A separate calculator page
  needs a registry entry and a doc entry in `src/docs/registry.ts`; shared
  calculator math belongs in `src/features/calculations/logic/`.
- Direction-aware styling uses logical utilities (`ms-`, `me-`, `ps-`, `pe-`,
  `start-`, `end-`, `text-start`, `text-end`, `border-s`) and `rtl:` variants for
  transforms; never physical `left`/`right`. Charts are wrapped in `dir="ltr"`.
- Data changes go through `src/data/repositories/*`; components read with
  `useLiveQuery`.
- `listTrades`/`listAssets` are deliberately whole-store reads ordered by the
  existing `openedAt`/`symbol` Dexie indexes; the pages filter and chart in
  memory. This accepted scale keeps the local-first app free of paging; revisit
  it with paged queries, not a schema migration, if a store outgrows a personal
  journal.
- Journal and Portfolio filtering lives in `src/features/*/logic/*Filters.ts`
  (`tradeFilters.ts`, `assetFilters.ts`), with shared primitives in
  `src/features/filters/`. A page shows a filters button (with an active
  group-count badge); every filter control lives in the filter sheet, opened
  from that button, except the two controls called out below. There is no
  on-page quick bar or chips. Filter state is
  page-local: it is not persisted to the URL or `localStorage` and resets when
  the page unmounts. The Journal Stats sheet offers every filter group except
  status and always analyzes closed trades. There are **two deliberate
  exceptions** to the sheet-only rule. The Journal Stats time-range control stays
  on the page below the filter row (period is the most frequent cut) while also
  appearing as a sheet section. The Journal Overview status segmented control
  stays inline above the trade list and shares `filters.status` with the sheet;
  it narrows only the list. The Journal Overview snapshot is always computed from
  all trades and does not follow filters, so its **All trades** label is literal.
  Do not move either control into the sheet or add more inline filters.
- Journal Overview and Portfolio Overview sorting uses the pure helpers in
  `src/features/journal/logic/tradeSort.ts` and
  `src/features/portfolio/logic/portfolioDisplay.ts` with the shared header
  `SortButton` and `SortSheet` (`src/ui/components/SortSheet.tsx`). Sort state is
  page-local like filters, selecting a field resets to its natural default
  direction, missing values sort last in either direction, and sorting applies
  after filtering without changing snapshots, totals, charts or allocation order.
- `__APP_VERSION__` and `__APP_PLATFORM__` are injected by `vite.config.ts` from
  `package.json` and `TAURI_ENV_PLATFORM`. Read them through `src/lib/version.ts`;
  never touch `process.env` from app code. The pre-paint theme config
  (`__THEME_INIT__`) is injected into `index.html` at build time by
  `src/theme/themeInit.ts` (`transformIndexHtml`), which single-sources theme
  ids, dark themes, accents and surface colors from `src/theme/accents.ts` and
  `src/theme/theme.ts` — update those modules, never the inline script in
  `index.html`.
- Fonts are self-hosted through the `@fontsource-variable` imports in
  `src/main.tsx`. `fontPreloadPlugin` in `vite.config.ts` injects the
  `<link rel="preload">` tags for JetBrains Mono latin, Vazirmatn arabic and
  Vazirmatn latin: node_modules URLs in dev, the emitted hashed WOFF2 assets in
  builds. Do not hard-code font URLs in `index.html`.
- PWA updates are prompt-mode: `vite.config.ts` sets `registerType: 'prompt'`,
  `injectRegister: false` and precaches `third-party-notices.txt`; `src/app/UpdateBanner.tsx`
  — mounted once in `AppRoot` outside `OnboardingGate` — registers the service worker
  independently of onboarding, offers the reload, checks for updates hourly and when
  returning to visibility at most every 15 minutes (skipped offline), and reports
  registration failures. With `injectRegister: false`, unmounting the banner silently
  stops the PWA from updating at all. Native builds disable the plugin, so the banner
  never shows there. Web builds run `scripts/check-pwa-build.mjs` to assert the built
  worker precaches the notices and the production CSP includes the inline-script hash.
- Tauri production CSP keeps `style-src 'self' 'unsafe-inline'` for React inline
  styles but omits `script-src 'unsafe-inline'` so Tauri's build-time inline-script
  hashes apply; `devCsp` keeps `'unsafe-inline'` for Vite dev.
  `src-tauri/capabilities/default.json` grants only event listen/unlisten and the
  notification permissions the web app calls (no `core:default`), and Windows-only
  Rust commands are registered behind `#[cfg(target_os = "windows")]`.
- User-facing documentation lives at `src/docs/{en,fa}/general/<slug>.md` and
  explains usage and formulas in plain behavior language, with concise rationale
  only where behavior would otherwise surprise or affect trust. It is complete
  and structurally parallel in English and Persian (matching headings and
  display-math counts). The retired meta guides (Design Philosophy, AI Usage,
  Platforms & Releases, Themes, Language) and the removed Getting Started,
  Markets & Symbols and Filtering & Stats guides remain deleted; do not
  reintroduce them or their content (markets and filtering live in Other).

## T3 Code

Run release and tagging from the main checkout, not a T3 worktree. Use
Current checkout for release threads and the `tauri-release` skill.
