# ClyTrade — Agent Notes

Local-first trading app: a PWA plus Windows and Android wrappers built with
Tauri v2. See `masterplan.md` for product direction.

## Commands

Node 22 is required (installed via nvm). Prefix commands in non-interactive shells:

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"
```

| Command                                | Purpose                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                          | Vite dev server                                                                                                                                                           |
| `npm run dev:lan`                      | Vite dev server on `0.0.0.0:7401` (strict) for LAN/phone testing                                                                                                          |
| `./scripts/live.sh`                    | Background live server on `0.0.0.0:7401` (strict); `LIVE_SERVER_PORT` overrides, log `/tmp/clytrade-liveserver.log`, stop with `kill $(cat /tmp/clytrade-liveserver.pid)` |
| `npm run build`                        | Typecheck + production build + PWA service worker                                                                                                                         |
| `npm run preview`                      | Serve the production build                                                                                                                                                |
| `npm run typecheck`                    | `tsc -b` across app and node configs                                                                                                                                      |
| `npm run lint`                         | ESLint (flat config)                                                                                                                                                      |
| `npm test`                             | Vitest run (jsdom, fake-indexeddb)                                                                                                                                        |
| `npm run format`                       | Prettier write                                                                                                                                                            |
| `npm run icons`                        | Regenerate PWA icons into `public/icons/`                                                                                                                                 |
| `npm run splash`                       | Regenerate Apple touch splash screens into `public/splash/`                                                                                                               |
| `npm run icons:native`                 | Regenerate Tauri/Android icons from `public/icons/icon-512.png`                                                                                                           |
| `npm run accents`                      | Regenerate accent palettes into `src/theme/accents.css`                                                                                                                   |
| `npm run a11y`                         | Local axe audit: key pages × 3 themes × desktop and mobile (serious/critical; `A11Y_URL` reuses a running server)                                                         |
| `npm run screenshots`                  | Capture desktop screenshots of the key pages into `screenshots/desktop/` (`SCREENSHOTS_URL` reuses a running server)                                                      |
| `npm run screenshots:install`          | Fetch the Chromium build Playwright needs (first run only)                                                                                                                |
| `npm run mockups`                      | Capture the v0.9 design-pass mockups into gitignored `screenshots/v0.9/`                                                                                                  |
| `npm run tauri:build`                  | Windows desktop build (needs Windows + Rust)                                                                                                                              |
| `npm run android:apk`                  | Android release APK (needs JDK 17, Android SDK/NDK, Rust)                                                                                                                 |
| `./scripts/android-signing.sh --setup` | Create/verify the Android release keystore and set the four GitHub secrets                                                                                                |
| `npm run version:set -- <version>`     | Bump the version in `package.json`, both lockfiles and `Cargo.toml`                                                                                                       |

Always run `npm run typecheck`, `npm run lint` and `npm test` before finishing work.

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
  Persian labels, left-to-right charts and a right-to-left layout. Read
  `src/docs/en/general/language.md` before changing any of it.
- Documentation bodies live in `src/docs/<locale>/` (complete for `en` and `fa`;
  a missing file falls back to English, and `src/docs/registry.test.ts` asserts
  every registered doc ships a distinct Persian body, so add both when adding a
  doc). Registry titles and summaries live in the i18n dictionaries, not in the
  markdown; fenced code blocks render `dir="ltr"` so formulas stay aligned under
  RTL.
- The app mark is `public/logo.svg` (pure white on pure black); the favicon,
  PWA icons and splash screens all render from it.
- Never hand-edit generated files (`public/icons/`, `public/splash/`,
  `src/theme/accents.css`). Regenerate them with `npm run icons` /
  `npm run splash` / `npm run accents`. Accent ids and labels live in
  `src/theme/accents.ts` and must stay in sync with the seed table in
  `scripts/generate-accents.mjs`; a test fails if the generated CSS drifts.
  The light blue `primary-surface` is pinned to the house `#ecf4ff` in the
  generator's `FEATURE_OVERRIDES` because the documented light ×.10 OKLCH rule
  clips it to `#eff4fb`; the other five accents stay on the rule.
  Splash device sizes live in `src/pwa/splash-screens.json`; the generator writes
  both orientations, the Vite plugin injects the `apple-touch-startup-image`
  links, and a test fails if an image is missing.
- `screenshots/desktop/**` is generated but committed for the README. Never
  hand-edit the PNGs; regenerate them with `npm run screenshots` after UI changes
  that affect the captured pages. The `screenshots/v0.9/` mockup set is local and
  gitignored.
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
  `scripts/patch-android-icons.mjs` sets the adaptive launcher background to
  black and insets the foreground into the 72dp mask after `tauri icon`, and
  `generate-icons.mjs` keeps the mark inside the maskable safe zone.
- Releases: the version lives in `package.json`; `src-tauri/tauri.conf.json`
  reads it from there and Tauri derives the Android `versionCode`. Use
  `npm run version:set -- <version>`, add a `CHANGELOG.md` entry, then tag
  `v<version>`. Artifact names are produced by `scripts/collect-artifacts.mjs`
  in `.github/workflows/release.yml` and carry the tag
  (`ClyTrade-v<version>-...`); do not rename builds by hand. The draft
  release body is generated from the matching `## [<version>]` section in
  `CHANGELOG.md` and prefixed with the badge download table; keep that heading
  in sync with the tag. Tag pushes
  also deploy the PWA to GitHub Pages via `.github/workflows/pages.yml` (base
  `/ClyTrade/`); that base belongs in the workflow, never in `vite.config.ts`.
  CI (`.github/workflows/ci.yml`) runs lint, typecheck, test, format:check and
  build on every branch push and PR; `pages.yml` and `release.yml` reuse it, and
  `release.yml` asserts the tag matches `package.json` before building. Node
  setup and `npm ci` live in `.github/actions/setup/action.yml`.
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

| Layer         | Location            | Notes                                                                                         |
| ------------- | ------------------- | --------------------------------------------------------------------------------------------- |
| App shell     | `src/app/`          | Router (hash), providers, top bar, drawer, subtab bar, update banner                          |
| Features      | `src/features/`     | UI + application logic per tab (`journal`, `portfolio`, `alerts`, `calculations`, `settings`) |
| Calculations  | `src/calculations/` | Pure, protected math layer                                                                    |
| Data          | `src/data/`         | Dexie schema (v3), zod models incl. `market.ts` and `price.ts`, repositories, backup          |
| Market        | `src/market/`       | Price providers, shared scheduler and cache, alert evaluation and native bridge               |
| Design system | `src/ui/`           | Primitives and layout components                                                              |
| Theme         | `src/theme/`        | MD3 CSS-variable tokens, theme switching and generated accent palettes                        |
| Localization  | `src/i18n/`         | Typed `en`/`fa` dictionaries, locale detection, formatting context and provider               |
| Docs          | `src/docs/`         | Markdown + registry rendered in Settings → Documentation                                      |
| Native shell  | `src-tauri/`        | Tauri v2 config, Rust entry point and the committed Android project                           |

Rules of dependency: features may import `ui`, `data`, `market`, `lib`, `theme`,
`calculations`.
`calculations` imports nothing except its own `types.ts` and `src/lib` helpers.
`market` may import `data` and `lib`; it must not import `features`, `ui` or
`i18n` (the caller passes notification text in).
`ui` imports nothing from `features`.
`src/i18n` may import `src/lib`; `src/lib` must never import `src/i18n` (calculations
depends on `lib`). Features, UI, theme and app layers may import `src/i18n`.

Dexie v3 adds four tables: `priceCache` and `marketSymbols` are ephemeral and
excluded from backups; `priceAlerts` and `alertEvents` hold alert rules and
history and are backed up. `alertEvents` is pruned to the newest 500.

## Calculations page

The Calculations tab is one live page (`CalculatorPage`) with an Inputs card and
a Results card; the registry has one entry, so `SubTabBar` hides itself. Inputs
live in an in-memory module store (`logic/calculatorInputs.ts`): they survive tab
navigation, clear on a full reload, and Clear empties them. Fee per side and
maintenance margin are prefilled from Preferences only until the store is
touched. Leverage stays blank and falls back to the calculated maximum leverage;
an empty risk uses the recommended risk, shown in the account currency. The math
is pure and lives in `logic/positionCalculator.ts`; the fee is per side and
charged on entry and exit, recommended risk is one-eighth Kelly, and the maximum
leverage is the highest multiple of 5 that keeps isolated liquidation 20% beyond
the stop. A manual leverage above it triggers the liquidation warning. Do not
move this math into `src/calculations/**` without owner approval.

## Market data and background

- `src/market/` owns the provider adapters, symbol resolution, the shared
  scheduler and cache, the pure evaluator and the native bridge. Nothing in
  `src/calculations/**` may import it.
- Automatic mapping (`useSymbolMappingSync`) resolves a cross-provider tie with
  `pickAutoCandidate` — the exact-base Binance USDT pair, else the best-ranked
  CoinGecko coin. Forms use `pickPreferredCandidate` and leave the choice to the
  user. Choosing a symbol while the market is Unspecified records it as crypto
  (and turns automatic pricing on for assets).
- One ref-counted scheduler exists per provider choice plus CoinGecko key, shared
  by every tab and form. TTLs: list pages and the foreground timer 5 minutes,
  detail forms 30 seconds, manual refresh a 60-second cooldown. Budgets: Binance
  60 requests and 1,200 weight per minute, CoinGecko 6 requests per minute
  keyless or 30 per minute with a key. The stale threshold is `STALE_MS` (15
  minutes) in `src/market/types.ts`; import it, never duplicate it.
- Background contract: the webview owns Dexie; native code only reads
  `background-snapshot.json` and appends to `background-events.json` in the app
  data directory. `buildBackgroundSnapshot` publishes the provider, optional key,
  locale, notification templates, stale threshold, open trades with levels and
  active rules; `useBackgroundSync` rewrites it (500 ms debounce) on data or
  preference changes and on startup, then imports and clears the queue on startup
  and visibility resume. A queued close applies only when the hit is under 24
  hours old and the trade's direction, target, stop and status still match;
  otherwise it becomes a `conflict` review event. Native code never writes
  IndexedDB.
- Windows: `src-tauri/src/background.rs` runs a Rust timer every 5 minutes while
  the app is tray-resident and skips a poll while the main window is visible;
  `src-tauri/src/tray.rs` owns the tray menu and the close decision
  (`unset`/`tray`/`quit` from the snapshot), `lib.rs` wires the close prompt, and
  `tauri-plugin-notification` posts the grouped toast.
- Android: `MarketWorker` schedules unique periodic work every 15 minutes with a
  connected-network constraint and is cancelled when background monitoring is
  off. `MarketSnapshot`, `MarketApi`, `MarketEvaluator`, `MarketRuleState` and
  `MarketQueue` implement the snapshot/queue contract and persist rule state
  between runs. The webview remains authoritative: queued hits are revalidated on
  import.
- PWA: no background mode. The foreground timer runs only while the document is
  visible, and the background card in the Alerts status details says so.

### Alerts page

- `AlertsPage` renders a compact `AlertStatusLine` (health dot plus selected and
  active provider and last/next refresh) and opens a details sheet containing the
  full `AlertStatusStrip` and `BackgroundMonitoringCard`. The sheet is the only
  place for monthly usage and background controls.
- Active rules render above Activity as compact rows. Activity controls share
  one labelled filter row (`Status` scope plus `Event type`), and `AlertActivity`
  is the single timeline. It opens on `Needs review` when the loaded events
  contain a review event, otherwise on `All`; the choice is initial and is not
  forced again. Review events render as `AlertReviewItem` warning cards with their
  actions and per-event delete; other events render as `AlertHistoryRow`.
  `Mark all read` stays in the header, and `Clear history` is a subordinate text
  action with the confirmation sheet.
- `logic/status.ts` owns the provider and error labels; `logic/alertActivity.ts`
  owns review detection and activity filtering. `AlertHistory`,
  `AlertReviewList` and `logic/alertHistory.ts` are gone — do not reintroduce a
  separate history list.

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
- Density: 48px mobile / 64px desktop top bar, 36px table rows, 56/64px grouped
  rows, 40px desktop controls / 48px touch targets
- Lists: trades, holdings and alert activity are feed cards; alert rules and
  settings are grouped panels
- Glass: on — app-wide Quill quiet-field backdrop (one centered cool pool,
  vignette) mounted behind the whole shell, so the chrome frosts it too;
  `glass-panel` on
  the top bar, section tabs, page cards (the `Card` default), page summary
  panels (journal snapshot, journal and portfolio stats summaries, alerts
  review, calculator results, docs featured), every sheet and dialog (the
  filter sheet, trade/asset/rule forms, confirmations, the Windows close
  prompt) and the navigation drawer, whose labels use `on-surface` so they stay
  legible over whatever sits behind the scrim; `glass-sub` on feed cards,
  holdings, alert rows, rule/doc groups, the themes accent panel and the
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
  recipe `glass`;
  approved 2026-12-12. One blur recipe (panels, cards,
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
- Approved: 2026-10-08; v0.9 house-style pass 2026-12-04; app-wide glass
  2026-12-12; stats analytics tint and App/System font 2026-12-12; glass off
  switch and light/OLED field calibration 2026-12-12; glass chrome, cards and
  filter sheet 2026-12-12; full glass coverage (sheets, fields, tints)
  2026-12-12; house pure-grey retint, selection-card exception and audit fixes
  2026-12-13; backdrop grain and frosted chrome divider 2026-12-14; glass
  top bars float over content, lighter light-theme glass fills, custom glass
  select popover, soft chrome bottom fade and lift 2026-12-15; Quill centered
  cool-pool backdrop 2026-12-15; black OLED chrome 2026-12-15; uniform stacked
  chrome 2026-12-15

## Conventions

- TypeScript strict, `noUncheckedIndexedAccess`, no `exactOptionalPropertyTypes`
  (React props friction).
- Tailwind v4 with MD3 color roles mapped in `src/theme/tokens.css`. Use semantic
  utilities (`bg-surface-container`, `text-on-surface-variant`) — never raw hex.
- Density: 40px controls and 36px table rows on desktop, 48px targets under `pointer: coarse`, 64px top bar, 48px subtab bar. Sizes live as tokens in `src/theme/tokens.css` and are exposed as Tailwind spacing aliases.
- Pages scroll vertically when content needs it; long lists and tables scroll
  inside their own region so surrounding controls stay put.
- Base styles belong inside `@layer base` in `src/styles/global.css`. Never add
  unlayered CSS rules: unlayered rules beat every Tailwind utility and silently
  break padding, button backgrounds and link colors.
- Navigation is registry-driven: the Calculations tab currently has one registry
  entry in `src/features/calculations/registry.ts`, so its subtab bar is hidden.
  A separate calculator page needs a registry entry and a doc entry in
  `src/docs/registry.ts`; shared calculator math belongs in
  `src/features/calculations/logic/`.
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
  inline next to the filters button (period is the most frequent cut) while also
  appearing as a sheet section. The Journal Overview status segmented control
  stays inline above the trade list and shares `filters.status` with the sheet;
  it narrows only the list. The Journal Overview snapshot is always computed from
  all trades and does not follow filters, so its **All trades** label is literal.
  Do not move either control into the sheet or add more inline filters.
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
- PWA updates are prompt-mode: `vite.config.ts` sets `registerType: 'prompt'` and
  `injectRegister: false`, and `src/app/UpdateBanner.tsx` — mounted once in
  `AppRoot` — registers the service worker and offers the reload. With
  `injectRegister: false`, unmounting the banner silently stops the PWA from
  updating at all. Native builds disable the plugin, so the banner never shows
  there.
- User-facing documentation lives in `src/docs/**` and must explain the _why_ behind
  opinionated decisions, not just the how.

## T3 Code

Run release and tagging from the main checkout, not a T3 worktree. Use
Current checkout for release threads and the `tauri-release` skill.
