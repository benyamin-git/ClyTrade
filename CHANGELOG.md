# Changelog

All notable changes to ClyTrade are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Removed

- Removed the historical design mockups, completed Superpowers plans and specs, the old code review and 0.13 roadmap, `masterplan.md`, `TODO.md`, the v0.9 mockup capture script and the `screenshots/v0.9/` set; README and AGENTS no longer reference them.

## [0.13.16] - 2026-12-23

### Changed

- Auto-mapping now respects an explicit **None** symbol choice, retries after switching provider, and maps live-priced sample crypto assets.
- Symbol and Strategy sorting is now locale-aware A→Z instead of UTF-16 code-unit order.
- Calculator fee and maintenance defaults keep following Preferences until those fields are edited, including when Preferences load late.
- Sort sheet field choices use a labelled radio group, and long notes and strategy chips wrap instead of clipping.

### Fixed

- Saving a trade edit no longer undoes a concurrent auto-close, manual close-at-level cannot race auto-close, and live-price updates no longer overwrite a newer quote or land on the wrong symbol.
- Reopened setup and confirmation sheets stack and restore history correctly on Android back, including the Replace confirmation, the navigation drawer and the SelectField menu.
- Preferences keep stored values when text is unparseable, CoinGecko key Clear/Save completion no longer clobbers newer typing, and a failed preference save stays visible when advancing onboarding.
- Onboarding no longer leaves a hidden Fresh choice selected after checking existing data, and a stale optimistic locale no longer reapplies after a later preference change.
- Alert Rules lists only watchable open crypto trades, excluding sample and non-crypto trades.
- Static holdings sort by their displayed $0 / 0% PnL instead of treating it as missing, negative zero is formatted as zero, and extreme finite inputs no longer produce non-finite metrics or calculator RR.
- Percent alert rules are capped at 1000%, with a Dexie v5 repair migration that clamps or disables legacy out-of-range rules; forms enforce length limits and parse `50 %` correctly.
- Feed cards expose contextual accessible names for edit and delete actions, and the Sort button no longer squeezes the section heading on narrow screens and Persian.
- Portfolio Stats valuation notes suggest live pricing only for live-capable crypto and use neutral cost-valuation copy for other static holdings.
- Replace imports report the actual number of settings written, and the third-party notices now list `es-toolkit 1.54.0`.
- Documentation, README and AGENTS copy match current behavior (live pricing, stale quotes, simplified numbers, maximum leverage), formula drift checks cover the documented formulas, and README screenshots were regenerated with localized Persian sample data.

## [0.13.15] - 2026-12-22

### Added

- Journal and Portfolio overviews now sort from a header sort sheet by field and ascending or descending direction. Journal offers Opened, Closed, Net PnL, R multiple, Duration, Fees, Symbol and Strategy; Portfolio offers Value, Unrealized PnL, PnL %, Quantity, Average cost, Current price and Symbol. Each field starts in its natural direction, missing values sort last, and sorting applies after filters without changing the overview snapshot, totals, Stats or allocation order.

### Changed

- Risk-to-reward notation is now **RR** instead of R/R across the calculator, guides and in-app text.
- Journal, Portfolio and Alert feed-card headers and row padding now align to the shared card layout.

### Fixed

- Updated `es-toolkit` to 1.54.0, clearing the production dependency audit advisory.

## [0.13.14] - 2026-12-22

### Changed

- Journal trade cards now show net PnL and R multiple on the first line for both open and closed trades; open trades compute them from the live current price when available. The metric grid always shows Entry, shows Current price instead of Exit for open trades, and adds direction-adjusted move percentages next to both current and exit prices.
- Portfolio holding cards label their price metric **Current price** to match Journal.

## [0.13.13] - 2026-12-22

### Added

- Open crypto Journal trade cards now show the live current price and its direction-adjusted move from entry, with a **Stale** badge when the quote is old.

### Changed

- Automatic symbol mapping now fills missing mappings for all open crypto trades, not only trades with a stop or target.

### Fixed

- The mobile back gesture now closes the top sheet instead of navigating back; stacked sheets and unsaved-changes confirmation stay guarded.

## [0.13.12] - 2026-12-22

### Added

- **Simplified numbers** display preference (on by default) under Preferences → Display: displayed prices, amounts and position sizes use up to four significant digits with no unnecessary cents or trailing zeros, while stored values, inputs and calculations keep full precision. Turn it off to restore the previous detailed formatting.

### Fixed

- Updated `parse5` to 8.1.1, clearing the production dependency audit advisory.

## [0.13.11] - 2026-12-21

### Changed

- Portfolio holdings now use live pricing or stay static at average cost: manual current-price entry is removed, non-live holdings are valued at cost with zero PnL, and only crypto assets can enable live pricing. Legacy stored manual prices are ignored without a schema migration, and sample holdings start with static USDT and live-mapped ARB.
- Portfolio holding cards and Journal trade cards share one layout: edit/delete actions sit in the identity header row, the PnL or entry line spans the card, details use a full-width 2×2 grid on mobile (4 across on desktop), and strategy, tags and notes span the full width. Journal cards now show trade notes, and Alerts active-rule cards and history rows use the same feed-card treatment.
- The Portfolio price status is compact, appears only when a refresh fails, and wraps the full provider label instead of truncating it.
- Updated the English and Persian Portfolio and Other guides, README wording, sample data descriptions and in-app strings for live/static pricing and the revised card structure.

### Fixed

- Journal stats chart tooltips use the active theme's text color.

## [0.13.10] - 2026-12-20

### Changed

- Calculations guide formulas use shorter variable names defined in the English and Persian legends, so each formula fits mobile widths with less wrapping.
- Documentation display formulas are separated by a divider with equal spacing above and below each formula.

## [0.13.9] - 2026-12-20

### Fixed

- Documentation formulas no longer need scrolling: display math scales to fit the available width, long English and Persian formulas stack into readable lines, and the resize observer only refits when the available width changes.
- Reduced-motion mode no longer turns every style change into an asynchronous transition, keeping synchronous layout measurements accurate.

### Changed

- The main top bar and section tabs share one frosted glass chrome material again, separated only by the intended divider line.

## [0.13.8] - 2026-12-20

### Fixed

- Trackpad scrolling no longer overscrolls or pans the app past its bounds on either axis: the document viewport is locked (`overflow: hidden; overscroll-behavior: none`) and the page, onboarding, sheet, select-menu, Markdown and section-tab scroll containers use `overscroll-none` with horizontal overflow clipped on vertical scrollers.
- The CoinGecko key field keeps text typed before the stored key finishes loading instead of overwriting it when the initial live query resolves.

## [0.13.7] - 2026-12-19

### Changed

- The glass quiet-field backdrop pool now follows the selected accent: every accent × theme in `src/theme/accents.css` derives `--app-backdrop-pool-a` / `--app-backdrop-pool-b` from that accent's theme primary (the Light primary in Light, the Dark primary in Dark and OLED) at the fixed per-theme alphas (Light .32/.15, Dark .141/.05, OLED .09/.032); default blue keeps the calibrated values. Tests assert the pool tokens and body-text contrast across all accents × themes.

## [0.13.6] - 2026-12-19

### Fixed

- The Alerts Needs review summary card keeps its full height and count when the page content overflows, instead of collapsing into a clipped strip above Active rules.

## [0.13.5] - 2026-12-19

Pre-1.0 hardening release covering the independent v1.0.0 readiness audit: data safety, alert/background correctness, native notification and refresh fixes, UI/accessibility truthfulness, and release hygiene.

### Added

- Bounded alert dedupe claiming and self-validating exports so long-firing rules cannot make a ClyTrade backup un-restorable; background import now honors foreground claims and validates full rule/trade geometry before importing.
- Windows foreground notifications through a native notify-rust path with real permission/delivery reporting and unified `/alerts/overview` routing; matched notification plugin 2.8.1, immediate Android foreground tap routing, native background run status, source-timestamp handling, localized tray labels, tray-click restore and Windows timer gating.
- Offline-cached third-party notices (full JS/Rust/declared Android license texts), SHA-256 checksums (`SHA256SUMS`), deterministic shuffled-test CI, `.nvmrc` Node 22 pin, portable `opencode.json`, and release checksum/changelog/version-check scripts.
- PWA hourly/visibility update checks, registration-error feedback, discard-changes confirmation for dirty forms, keyboard type-ahead in `SelectField`, and a passing 312-audit accessibility matrix.

### Changed

- Restores now keep device-local background/Windows-close settings local, preserve native quota usage, reset native queue/state safely, and isolate generation changes; factory reset reports native failures separately without claiming data remained.
- Auto-mapping respects pinned price providers; Binance symbol fetches isolate invalid/delisted symbols across TypeScript, Rust and Kotlin; native rule-state freshness and evaluator guards align with the web app.
- Trading and portfolio forms are truthful: closed timestamps default to end-of-day, out-of-range numeric input is rejected instead of clamped, stale cached quotes are labeled with their timestamp, `priceUpdatedAt` tracks real updates, sample controls/references are excluded, and form errors clear when corrected.
- Calculator guards fee/break-even/expectancy edge cases, timestamp schemas are bounded, cross-trade tag variants merge case-insensitively, Persian chart dates use bidi isolation, and long mobile display math keeps a readable minimum scale with focusable scrolling.
- Persian RTL trade card values stay aligned with labels, onboarding transitions reset scroll and keep Continue/Back visible, first Tab reaches the skip link, and single-view tabs/status sheets/empty states are cleaned up.
- Release tooling updates README version links and checks the changelog early; Tauri production CSP drops `script-src 'unsafe-inline'`, capabilities are narrowed to used permissions, and Windows-only commands are conditionally registered. Cargo pins Tauri `=2.12.7`/notification `=2.8.1` with MSRV 1.90.

### Fixed

- Cooldown timers no longer tick forever or leave expired manual-cooldown errors, mapping-failure Retry bypasses backoff, foreground notifications respect visibility, TS/native notification formatting and tie ordering match, and symbol-list refresh accounting shares provider budgets and keyed limits.
- Onboarding blocks Continue on preference-save failures, clears CoinGecko keys race-free, debounces numeric preference writes, separates export download success from reminder-write failure, makes event-read updates atomic, and surfaces multi-tab Dexie upgrade blocking instead of hanging.
- Test suite is order-independent under fixed-seed shuffle; KaTeX ships once at 0.19.1 with zero production advisories; release notices no longer misattribute OFL text; Android launcher icon source tree drift and release legacy gaps are fixed.
- Native/background rough edges: Android Worker rechecks foreground before committing, native last-run/error status is exposed, tray labels localize, Windows background timer does not spawn when monitoring is off, and native event/queue contracts include mapped provider identity where available.

## [0.13.4] - 2026-12-18

### Changed

- Rewrote the in-app documentation into seven focused guides in English and Persian: Trading Concepts & Terminology, Calculations, Journal, Portfolio, Alerts, Other and Data & Backups. Removed Getting Started, replaced the terminology tables with short bullet lists, renamed Position Calculator to Calculations with Inputs and Results sections, moved calculator fallbacks and condensed markets/symbols plus filtering/stats into Other, and trimmed Journal, Portfolio and Alerts.
- Display math now scales down to fit narrow mobile viewports instead of scrolling horizontally; Documentation Home features Trading Concepts & Terminology and calculator help opens the Calculations guide.

## [0.13.3] - 2026-12-18

### Added

- Nine rewritten documentation guides in English and Persian — Getting Started, Trading Concepts & Terminology, Position Calculator, Journal, Portfolio, Alerts, Markets & Symbols, Filtering & Stats, and Data & Backups — with mirrored headings, display math and clickable cross-guide links.
- KaTeX math rendering for inline and display formulas (`remark-math`, `rehype-katex`, `katex` CSS/fonts bundled and precached); display math stays left-to-right and horizontally scrollable in RTL guides, and root-relative guide links navigate in the same tab.
- Worked numeric examples and formula-drift tests for Position Calculator, Journal and Portfolio, plus registry/content parity guards and third-party notices for the new math dependencies.

### Changed

- Removed the Design Philosophy, AI Usage, Platforms & Releases, Themes and Language guides and their metadata; README/AGENTS carry standalone Persian/theme notes and updated documentation rules.
- Documentation Home keeps the featured Getting Started card and grouped card layout with refreshed English/Persian metadata; calculator help and accessibility coverage target the Position Calculator guide.

## [0.13.2] - 2026-12-17

### Changed

- Documentation is now a top-level tab with a Home overview listing every guide and one subtab per guide, opening each guide as a full page instead of a sheet.
- Calculator help now opens the Position Calculator guide in the Documentation tab, and onboarding copy lists the new Documentation tab.

## [0.13.1] - 2026-12-17

### Added

- Enter / Next on a mobile keyboard advances to the next field in Settings → Preferences, first-run setup, trade, asset and alert-rule forms, filter sheets and the calculator.
- Third-party notices open from a Data Controls button in an in-app sheet with loading and failure states instead of a plain external text link.

### Changed

- Segmented pill tracks no longer inset the selected accent fill at the first and last options.
- Backdrop gradients rebalanced: Light shows a clearer centered blue pool and OLED uses a subtler glow.
- Journal Stats places the time range below the filter row, and Journal Overview drops the duplicate filter-bar trade count so Filters and Add trade stay on one row.

## [0.13.0] - 2026-12-17

ClyTrade 0.13.0 is a pre-1.0 release that carries the guided setup, alerts and notification overhaul, v4 backups, accessibility work and hardened delivery planned toward v1.0.0. Existing v0.12.0 installs are shown the new guided setup once with stored preferences preserved; fresh installs start with blank account size and risk defaults.

### Added

- Guided five-step onboarding (Welcome, Appearance, Preferences, Data, Calculations) with live language/theme changes, shared Settings panels, Skip setup, data sample/import choices, Replace confirmation, transactional Finish and a Preferences Setup card to reopen it. Completion is device-local; factory reset re-triggers it while Replace restore does not.
- Truthful alerts: cache/live/no-checks/unmapped status, stale price labels and hidden distance, rule and event notes across rows/history/review/notifications, review refresh loading/success/cooldown/failure feedback, stale rule/trade copy, conflict guidance and confirmation for single-event deletion while keeping dedupe claims.
- Platform-honest notification permission UX: desktop web uses Service Worker notifications with Notification fallback and failure messaging; mobile browsers/PWAs hide OS permission controls and use the Alerts Activity timeline as the in-app inbox; Windows denied guidance points to Windows Settings; Android foreground notifications use the alerts channel; Windows and Android notification taps open Alerts; foreground notifications and background monitoring are separate controls.
- Safe v4 backups (`schemaVersion: 4`) with alert dedupe claims and appearance (`theme`, `accent`, `font`, `glass`, `followsSystem`), validated transactional restore, explicit Merge (keeps local preferences/appearance) and confirmed Replace (restores backup settings/appearance), local-only last-backup reminder, backend `isSample` flags with persistent removal and Undo banner, and full factory reset covering data, appearance, language mirror, caches, alert state, native state and onboarding.
- Onboarding and Settings share extracted Appearance and Preferences panels (trading defaults, display, market data, interface, Windows close row, CoinGecko key explicit save with success/failure feedback, nullable defaults and inline validation).
- Journal and Portfolio validation and truthfulness: preserved trade timestamps on edit, closed-before-opened and stop/target geometry validation, tag dedupe, duration filter in days with decimals, win-rate hint including break-even count (`2W · 1L · 1BE`), auto-close limited to eligible open crypto mapped trades with a level, portfolio quantity/effective-price rules and stale automatic-price handling.
- Calculator refinements: risk fallback chain (input → Preferences risk per trade → 1/8 Kelly) with source hint, blank fee hides fee-dependent outputs with a hint, leverage falls back to liquidation-safe maximum leverage with warning, Clear restores Preferences fee/maintenance defaults, fees in risk affects the Journal R denominator.
- Accessibility and shell work: route titles/focus announcements, skip link, lazy route error boundary, Suspense busy status, modal stack with top-only Escape/Tab and inert lower layers, portal modal drawer, named radiogroups and described group hints, forced-colors focus outlines, Markdown GFM tables and single-styled block code, LTR numeric inputs, opaque-mode 3:1 control outlines while keeping the approved glass look, and a blocking multilingual/theme/glass accessibility matrix with onboarding and forced-colors coverage.
- Delivery and security: CSP for web PWA and Tauri IPC/provider origins, Android WebView navigation guard and background snapshot/queue v2 with per-event acknowledgements and durable native state/quota, least-privilege SHA-pinned workflows with web/Rust/Android JVM/Windows check/a11y CI jobs, consolidated single tag release workflow with Pages build/deploy, preflight/CHANGELOG/artifact assertions, strict artifact collection, validated version bumps with check/dry-run, Dependabot and SECURITY.md.
- Third-party notices for JetBrains Mono and Vazirmatn (SIL OFL 1.1) and runtime dependencies in `THIRD_PARTY_NOTICES.md` and `public/third-party-notices.txt`, linked from Settings → Data Controls and README; AI Usage documentation refreshed. See also [Third-party notices](THIRD_PARTY_NOTICES.md).

### Changed

- Notification permission, demo-key, preference, delete, toggle and review actions now surface failures instead of silently swallowing them; destructive sheets stay open with localized errors on failure.
- Background monitoring toggle awaits snapshot publication and native scheduling success and rolls back with an error if either fails.
- Documentation refreshed in English and Persian for the single live Position Calculator, alerts/notifications/background behavior, data and backup v4 semantics, themes/glass limitations, language/date caveats, PWA-only iOS scope, tap routing, onboarding and release workflow. Persian terminology standardized on تارگت and حد ضرر.
- CI/release workflows: `pages.yml` removed; tag pushes run one `release.yml` workflow; branch pushes run CI without duplicate tag checks.

### Fixed

- Stale cached prices are no longer labeled Current; status no longer says Waiting when fresh cache or no active checks; unmapped/error states are visible and cooldown timers stop cleanly at expiry.
- Windows close prompt flushes snapshot and preference, rolls back settings/snapshot and shows an inline alert if native resolve fails, and offers Cancel.
- Install prompt is captured before React mount and prompt rejections are handled gracefully; PWA precache excludes splash images, avoids duplicate icon URLs and includes manifest `id`/`lang`.
- Release artifact collection rejects missing, stale or multiple files and selects only the release universal Android APK; version bumps validate every manifest and reject dirty worktrees unless allowed.
- Notification bodies include rule notes, foreground/background templates align across platforms, and all notification taps route to `/alerts/overview`.
- Reopened setup overlays the full viewport outside the inert app container and scrolls correctly with safe-area padding; Preferences setup copy is shorter, and Portfolio Stats shows its analyzed asset count beside a compact Filters button on mobile.

### Removed

- Unused `DataTable` component and test; duplicated Pages workflow; unused Android `RECEIVE_BOOT_COMPLETED` permission; uncompiled iOS notification command/deps (iOS remains PWA-only).

## [0.12.0] - 2026-12-15

### Changed

- Glass chrome floats over the scrolling page: the top bar and section tabs
  share one frosted material, separated only by a thin divider, and the chrome
  stack casts one shared lift while page content blurs beneath it. OLED chrome
  uses a black fill so it blends into true black.
- The quiet-field backdrop adopts Quill's centered cool pool and circular
  vignette; Light uses a stronger blue pool and the old paper scrim is gone.
- Form selects open a custom portal-rendered glass combobox instead of the
  native dropdown, with arrow, Home/End, Enter and Escape keyboard support.
- Alerts activity puts **All** first in the status filter and sizes the filter
  row to its content; segmented pill tracks keep the standard control height.

## [0.11.1] - 2026-12-14

### Changed

- Glass chrome is the quiet field itself, frosted: the top bar and section tabs
  no longer paint a fill, sheen, lift or inset edge, and one 1px soft outline
  marks where the chrome ends. The top bar no longer reads as a lighter slab
  against the page.
- The quiet field carries a static grain tile (4% in Light, 3% in Dark and
  OLED), so the backdrop's wide gradient no longer shows visible 8-bit bands.

## [0.11.0] - 2026-12-13

### Added

- JetBrains Mono and Vazirmatn are preloaded, so the app font paints with the
  first text instead of swapping in after it.

### Changed

- Light, Dark and OLED neutrals are house pure greys: the surface rungs, glass
  fills and quiet-field backdrop share one neutral ramp that no longer drifts
  with the accent.
- The light `primary-surface` is pinned to the house `#ecf4ff` instead of the
  rule's clipped `#eff4fb`.
- Persian body text uses 14/22 and 16/26 line heights, and disabled controls
  sit at 38% opacity.
- Settings → Themes previews the font choice with **App font** and **System
  font** specimen cards (`Aa 123`) and the shared picker selected state.
- Settings switches share one `ToggleField` layout: the switch trails its label
  inline and the thumb no longer carries a check or cross glyph.

### Fixed

- A sheet rendered with **Glass effects** off uses the correct surface rung
  again, matching the panels behind it.
- Section subtab pills stay compact inside their 40px desktop and 48px touch
  targets instead of filling the bar.

### Removed

- The historical `docs/redesign/` archive and the finished 2026-10-08
  house-style plan.

## [0.10.3] - 2026-12-12

### Changed

- Glass now covers the whole app shell: the top bar, section tabs and
  navigation drawer frost the same backdrop as the pages, and cards use the
  glass surface by default.
- Sheets and dialogs are glass, including the filter sheet, the trade, asset and
  rule forms, confirmations and the Windows close prompt.
- Form fields, segmented tracks, chips, tonal buttons, badges, icon tiles and
  the calculator result tiles use translucent glass instead of opaque surfaces.
- Segmented tracks and form fields share the feed-card material — the same
  smoked fill, sheen and hairline edge — in Light, Dark and OLED.
- The solid fallbacks for browsers without `backdrop-filter`, reduced
  transparency and the **Glass effects** switch cover the new surfaces.

## [0.10.2] - 2026-12-12

### Added

- A **Glass effects** switch in Settings → Themes. Turning it off hides the
  backdrop and renders every glass surface as an opaque theme panel while
  keeping the layout, colours and type; the choice is stored locally and
  included in backups.

### Changed

- The Light backdrop now uses a neutral pool and vignette strong enough for the
  white glass panels to separate from the page on a bright screen.
- OLED gets the backdrop visibility lift that 0.10.1 intended for it, and Dark
  returns to its 0.10.0 intensity.

## [0.10.1] - 2026-12-12

### Added

- A font setting in Settings → Themes with **App font** (the default JetBrains
  Mono for Latin and Vazirmatn for Persian) and **System font** (the platform UI
  stack). The choice applies before the first paint and is included in backups.

### Changed

- The Journal and Portfolio Stats analytics cards now use the tint-tier glass
  surface instead of opaque panels, so the backdrop shows through while their
  data marks stay solid.
- The quiet-field backdrop is more visible in Dark and OLED, with a slightly
  softer vignette so glass edges read without lifting text contrast.

## [0.10.0] - 2026-12-12

### Added

- A glass surface treatment across every page in Light, Dark and OLED: one
  quiet-field backdrop behind the app shell, blurred summary panels, and
  tint-only feed, holding, alert, documentation and accent cards.
- Solid fallbacks for browsers without `backdrop-filter` and when the system
  asks for reduced transparency, so text and controls stay readable.

### Changed

- Page summaries now use a neutral glass panel instead of an accent-tinted
  feature panel; the accent stays on actions, selection and status.
- Portfolio Overview places the allocation bar and legend inside its summary
  panel, replacing the separate allocation card.
- Inputs, menus, dialogs, sheets, tables, charts and forms stay opaque.
- The in-app design documentation explains the glass rules and the quiet-field
  backdrop in English and Persian.

## [0.9.1] - 2026-12-04

### Changed

- Selected subtabs, navigation items, segmented controls and multi-select chips
  now fill with the accent colour instead of only outlining it; the journal
  Long/Short control fills with the vivid profit/loss tones.
- Profit and loss colours are more vivid in every theme, and the Portfolio map
  paints each cell solid with tone-matched labels instead of a faint tint.
- The Alerts tab badge fills with the accent away from Alerts and inverts on the
  selected tab; the top-bar unread badge uses the same accent fill.
- Alerts lists Active rules above Activity, with one labelled filter row for the
  Status scope and Event type.

## [0.9.0] - 2026-12-04

### Changed

- Rebuilt the interface around the design house style: fixed neutral surfaces
  independent of the active accent, blue feature panels, new profit/loss/warning
  tones and a denser surface ladder across Light, Dark and OLED.
- Replaced Roboto with JetBrains Mono for Latin text, kept Vazirmatn for
  Persian, and introduced a shared label/micro/title/heading/display type scale.
- Tightened density to a 48px mobile / 64px desktop top bar, 36px table rows,
  56/64px grouped rows and 40px desktop / 48px touch controls.
- Turned trades, holdings and alert activity into full-content feed cards;
  active alert rules and settings now use grouped panels, and the allocation
  legend is a compact table.
- Added one accent feature panel per screen where a true hero exists: Journal
  stats net PnL, Portfolio totals, Calculator R/R, Documentation "Start here"
  and the Alerts review count. Journal overview deliberately has none.
- Restyled buttons, inputs, segmented controls, chips, sheets, filters, forms,
  tables, empty states, navigation and the documentation reader for the same
  system.

## [0.8.0] - 2026-12-01

### Added

- Calculator sizing from the recommended risk when the risk field is empty,
  with the dollar amount shown in the field, required margin as a share of the
  account size, and a calculated maximum leverage that keeps isolated-mode
  liquidation at least 20% beyond the stop.
- A calculator warning when a manually entered leverage would liquidate before
  the stop.

### Changed

- The calculator no longer pre-fills 10× leverage; a blank leverage uses the
  calculated maximum, and a manual value overrides it.

## [0.7.0] - 2026-11-30

### Added

- A redesigned **Journal overview** with an all-time snapshot, an
  All / Open / Closed control that filters only the trade list, and carded
  trade rows that open the editor.
- A curve-first **Journal stats** page with the period and net PnL in the
  equity-curve header, a five-cell performance strip and a full-width per-trade
  PnL chart.
- An allocation-first **Portfolio overview** with a value/PnL/cost hero, a
  shared allocation bar and value-ordered holdings.
- A **Portfolio map** on Portfolio stats: a value-sized, PnL-colored treemap
  beside a merged allocation card with a legend and total row.
- A triage-first **Alerts** layout with Activity above the rules and compact
  rule rows.
- An answer-first **Calculations** page with an R/R and required-margin hero
  above grouped Position, Levels and Edge results.
- Grouped **Preferences**, a theme gallery with richer previews and accent
  triads, a two-step **Restore** flow with radio mode cards, and a Start here
  card in **Documentation**.

### Changed

- Boolean settings share one compact pill toggle across Preferences, trade
  auto-close and asset automatic pricing: the thumb slides across an X-to-check
  icon and the track shifts from grey to accent.
- The Journal overview scrolls as one page, matching Portfolio, and its recent
  trades card expands to fill the viewport when scrolled to the bottom.
- The Portfolio overview scrolls as one page and its holdings card expands to
  fill the viewport when scrolled to the bottom.
- Alert rules have a dedicated **Delete alert** section in their edit sheet,
  with the same confirmation used by the rules list.
- Journal-trade alert rows now show a delete action. Confirming it clears the
  trade's target and stop while leaving the trade open.
- Alerts Activity opens on **Needs review** when review items exist, and on
  **All** otherwise.
- Portfolio rows on mobile open the editor when tapped; the pencil is shown
  only on desktop, while delete stays beside the row.
- The Journal overview snapshot is always computed from every trade and does
  not follow filters.
- Settings pages are centered on wide screens and their notes sit above the
  cards.
- Data Controls presents Restore first and isolates reset in a Danger zone.

### Fixed

- Open risk in the Journal snapshot honors the **Fees in risk** preference and
  excludes stopless positions from the dollar sum.
- The full-height card on Journal and Portfolio no longer slides under the
  subtab bar when the device reports a bottom safe-area inset.

## [0.6.1] - 2026-11-27

### Changed

- **Alerts** now use a compact status line with a live, stale, waiting or error
  health dot, the selected provider and the last or next refresh. The full
  status strip, CoinGecko monthly usage and background monitoring open in a
  details sheet.
- Alert rule cards show the current price, distance to the target or stop and
  the range position at a glance.
- Review items and history share one **Activity** timeline. Filter it by
  **Needs review**, **Unread** or **All**, and by event type.
- **Mark all read** stays in the activity header; **Clear history** is a
  subordinate text action with the same confirmation.

### Added

- Review items can be deleted individually, alongside their close, edit,
  refresh and dismiss actions.

## [0.6.0] - 2026-11-26

### Added

- **One live position calculator.** The Calculations tab is now a single page
  with shared inputs for risk, entry, target, stop, per-side fee, leverage,
  maintenance margin and win rate. It returns required margin, R/R, P&L,
  notional, unit size, stop and target distances, liquidation distance and
  price, break-even win rate, expectancy and recommended risk as you type.

### Changed

- Position sizing charges the fee on entry and exit, infers direction from the
  stop and then the target, and pre-fills leverage, fee per side and maintenance
  margin from Preferences.
- Recommended risk uses one-eighth Kelly and clamps a negative edge to 0%.
- Calculator inputs survive tab changes but clear on a full reload; **Clear**
  empties them.
- The Calculations tab hides its subtab bar and keeps Inputs and Results on one
  page.

### Removed

- The seven separate calculator pages and their documentation, replaced by the
  new overview page.

## [0.5.6] - 2026-11-20

### Changed

- New app mark: an abstract white symbol on a pure black background, used for
  the favicon, PWA icons, splash screens and native builds.

## [0.5.5] - 2026-11-07

### Added

- Alert history entries can be deleted one at a time with the trash button, or
  all at once with **Clear history**; clearing removes the in-app record only
  and leaves alert rules and journal trades untouched.

## [0.5.4] - 2026-11-04

### Fixed

- A blocked notification permission now offers **Open settings** on Android and
  iOS, and the status refreshes when you return to the app. The browser shows
  where to allow notifications instead of leaving a dead end.
- Background monitoring no longer stays greyed out on Android when notifications
  are already allowed.

## [0.5.3] - 2026-11-02

### Changed

- The Alerts page uses one consistent section-header pattern: **New alert**,
  **Mark all read** and **Refresh prices** sit in their card headers with
  breathing room, the status card is a compact stats grid, and the history
  **All/Unread** filter matches the journal's **Long/Short** control and stays
  beside the event-type filter on phones.

## [0.5.2] - 2026-11-02

### Fixed

- Rounded cards clip their contents, so the journal and portfolio table headers
  no longer paint over the card's top corners when rows are present.

## [0.5.1] - 2026-11-01

### Added

- Choosing a **Market symbol** while the market is Unspecified now records the
  symbol's market (Crypto) and turns automatic pricing on in the asset form; the
  journal trade form uses the same picker and can prefill the entry price.

### Changed

- New assets default to automatic pricing when the market is Crypto or
  Unspecified, and new journal trades prefill the entry price from the live
  quote once their symbol is mapped.
- Sample data ships explicit market mappings for its crypto holdings and open
  crypto trades, so live prices appear immediately; the forex and stocks
  examples remain manual.

### Fixed

- Automatic price mapping no longer stops at a cross-provider tie. It picks the
  exact-base Binance USDT pair, or the best-ranked CoinGecko coin when no USDT
  pair exists, so BTC, ETH, SOL, LINK and similar symbols resolve without a
  manual pick. Choosing a symbol in the form still overrides it.
- The portfolio price cell shows a short **No live price** label instead of the
  full save-and-enter-manually sentence; the full hint remains in the form and
  as a tooltip.

## [0.5.0] - 2026-10-26

### Added

- **Price alerts** — a top-level Alerts tab with custom price rules (above,
  below, crossing, range) and percent rules (up, down, either direction),
  Once / Cross-back / Cooldown repeats, a status strip, a review queue, a
  500-event history and an unread badge in the drawer and top bar.
- **Trade target and stop alerts** — every open journal trade with a level is
  watched with direction-aware comparisons, whether or not auto-close is on.
- **Auto-close** — an optional per-trade switch (with a Preferences default)
  closes a trade at the exact target or stop when one fresh level is hit, adds
  the `auto-closed` tag and a localized note, and leaves the trade editable.
  Gaps, stale quotes and changed background hits go to review instead of
  closing.
- **Live crypto prices** — Binance and CoinGecko providers behind one shared
  cache and scheduler: 5-minute list refresh, 30-second detail refresh,
  5-minute foreground timer and a 60-second manual cooldown. A 15-minute stale
  guard blocks alerts and closes on old data.
- **Automatic portfolio prices** — a per-asset switch, on for new crypto
  assets, writes fresh prices into Current price and shows a Stale badge for old
  quotes. Manual and non-crypto assets stay manual.
- **Background monitoring** — opt-in grouped OS notifications on Android
  (WorkManager, about every 15 minutes) and Windows (tray timer, every 5
  minutes); queued hits are revalidated and applied on the next open. The PWA
  has no background mode.
- **Market data settings** — provider choice (Auto / Binance / CoinGecko), an
  optional CoinGecko Demo key, notification permission status, auto-close
  default and the Windows close behavior.
- **Backup schema v3** — backups include alert rules and history and exclude the
  CoinGecko key, price cache, symbol lists and native queue. v1 and v2 files
  still import.

### Changed

- Dexie v3 adds `priceCache`, `marketSymbols`, `priceAlerts` and `alertEvents`;
  existing trades get auto-close off and existing crypto assets get automatic
  pricing on.
- New journal entries prefill the entry price and new portfolio entries the
  current price; ambiguous symbols resolve through a provider picker.
- Documentation, README and AGENTS describe the price layer, alerts and platform
  limits.
- The Tauri JS and Rust dependencies are pinned to matching versions for the
  Android release build.

### Security

- The CoinGecko key is stored locally, masked in the UI, excluded from backups
  and never written to logs.

## [0.4.1] - 2026-10-25

### Changed

- Android: release-signing verification release. No functional changes; 0.4.1
  confirms that release-key APKs update in place after the one-time 0.3.0
  migration.

## [0.4.0] - 2026-10-24

### Added

- **Theme and accent in backups** — exports include the current theme and accent
  under `data.ui`, and imports apply them, so a restore looks the same on another
  device. Backups stay schema version 2; older files without `ui` still import.
- **Apple splash screens** — generated `apple-touch-startup-image` links cover
  current iPhone and iPad sizes in both orientations.
- The app asks the browser for persistent storage (`navigator.storage.persist()`)
  where supported, reducing the chance that the local database is evicted.

### Changed

- Sample strategies, notes and asset names follow the interface language.
- Calculator unit toggles (percent or currency) are remembered per field between
  visits.
- Pinch and double-tap zoom are disabled and the viewport scale is locked, so an
  accidental gesture cannot zoom the interface.
- GitHub Actions were updated to Node 24-compatible majors, clearing the runner
  deprecation warnings.

### Fixed

- **Android in-place updates** — release APKs are signed with a stable project
  keystore from CI secrets, so newer release-key APKs install over each other
  without uninstalling the app or losing local data. Builds up to 0.3.0 used
  per-run debug keys, so the first release-key install from one of those needs a
  one-time backup, uninstall and restore. `./scripts/android-signing.sh --setup`
  provisions the keystore and the four repository secrets.

## [0.3.0] - 2026-10-10

### Added

- **Install on iPhone** — the PWA is deployed to GitHub Pages on every `v*`
  tag, so it can be installed from Safari with Add to Home Screen. The Data
  Controls page explains the Safari-only flow, and backup export opens the iOS
  share sheet so the file can be saved to Files.
- `VITE_BASE` lets the production build run under the `/ClyTrade/` Pages path;
  local and Tauri builds keep the root base.
- **Persian documentation** — every in-app documentation page now has a Persian
  body; English stays the fallback for future locales.

### Changed

- **Design aligned with the house style.** Themes are now Light / Dark / OLED
  (`light`/`dark`/`oled`); stored Material Light, Material Dark and Black Night
  choices migrate before the first paint. Accents are now exactly Blue
  (default), Teal, Green, Orange, Rose and Violet — Lime, Amber and Purple are
  removed and stored picks migrate to the nearest accent. Every accent palette
  was regenerated with the house derivation rules, so accent colors shift
  slightly. The app icon mark now uses the blue accent.
- **Accessibility.** Desktop controls and table rows are 40px and touch targets
  48px; compact buttons and the unit switch were raised to the floor, segmented
  pickers use radio-group semantics, table rows are pointer-only with explicit
  action buttons, charts expose names and hidden data tables, and placeholder
  text meets contrast.
- **Persian terminology** — the interface and the docs now say «حد ضرر» for
  stop loss (previously «استاپ»), «تارگت» for the target filter (previously
  «حد سود»), and R / «میانگین R» for R multiples (previously «RR»), plus a few
  Persian spelling and consistency fixes.

### Fixed

- Documentation: fenced code blocks and inline code render left-to-right inside
  the Persian right-to-left layout, so formula alignment is preserved.
- iOS: the status bar style follows the theme (`default` for the light theme,
  translucent dark for the dark themes) instead of staying translucent and
  turning white-on-white in the light theme.

## [0.2.0] - 2026-09-30

### Added

- `npm run dev:lan` serves the dev build on `0.0.0.0:7401` so it can be opened
  from a phone or another device on the same network.
- `./scripts/live.sh` runs that server in the background on `0.0.0.0:7401`, with
  a log in `/tmp/clytrade-liveserver.log`, a pid file to stop it and
  `LIVE_SERVER_PORT` to override the port.
- `npm run screenshots` captures the journal, portfolio, Position Size and theme
  pages with the sample data, and the README shows the results.
- **Localization** — English and Persian (فارسی) with a language selector in
  Preferences. Persian runs the interface right-to-left, uses a bundled Vazirmatn
  font, formats dates and numbers with Persian labels while keeping Latin digits
  and Gregorian dates, and is saved with preferences so it travels in backups.
  UI text lives in typed `src/i18n/` dictionaries, documentation in
  `src/docs/<locale>/` with an English fallback.

### Changed

- **Persian terminology** — financial labels now use the vocabulary traders say
  (مارجین، استاپ/تارگت، سایز پوزیشن، ارزش پوزیشن، لیکویید شدن، RR) instead of
  literal dictionary translations, and names that clashed were disambiguated
  (ژورنال، سبد سرمایه، تنظیمات شخصی، بازیابی / پشتیبان‌گیری).
- **Persian themes page** — «تم» replaces «پوسته», «رنگ اصلی» replaces «رنگ تأکید»,
  the descriptions keep the Latin Material Design 3 name instead of translating it,
  and the black-night theme is called «متریال AMOLED».

### Fixed

- Android: the app no longer bleeds into the status and navigation bars. The
  shell consumes the system safe-area insets (top bar and drawer headers clear
  the status bar, page content and sheets clear the gesture bar) and the status
  bar icon colors follow the in-app theme instead of the system theme.
- Changing one preference (for example the currency) no longer reverts the
  interface language to the value that was stored when Preferences was opened.

## [0.1.0] - 2026-09-23

First tagged release. Windows and Android builds are unsigned test builds; the
PWA remains the reference platform.

### Added

- **Journal** — futures and perp trades with derived net PnL, R multiples and
  per-trade stats, plus filterable equity curve and PnL charts.
- **Portfolio** — spot holdings with blended cost basis, manual prices,
  unrealized PnL and allocation charts.
- **Calculations** — seven calculators (Position Size, Margin & Leverage,
  Liquidation Price, Risk / Reward, Fees & PnL, Average Entry / DCA,
  Spot ↔ Futures) that compute as you type.
- **Settings** — default inputs, three themes with eight accent colors, JSON
  export/import/reset, sample data and the full documentation.
- **PWA** — installable app with offline caching, standalone display and
  generated icons.
- **Native builds** — Windows (`.exe`) and Android (`.apk`) wrappers built with
  Tauri v2 and published from CI.

[Unreleased]: https://github.com/benyamin-git/ClyTrade/compare/v0.13.16...HEAD
[0.13.16]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.16
[0.13.15]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.15
[0.13.14]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.14
[0.13.13]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.13
[0.13.12]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.12
[0.13.11]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.11
[0.13.10]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.10
[0.13.9]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.9
[0.13.8]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.8
[0.13.7]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.7
[0.13.6]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.6
[0.13.5]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.5
[0.13.4]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.4
[0.13.3]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.3
[0.13.2]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.2
[0.13.1]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.1
[0.13.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.13.0
[0.12.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.12.0
[0.11.1]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.11.1
[0.11.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.11.0
[0.10.3]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.10.3
[0.10.2]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.10.2
[0.10.1]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.10.1
[0.10.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.10.0
[0.9.1]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.9.1
[0.9.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.9.0
[0.8.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.8.0
[0.7.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.7.0
[0.6.1]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.6.1
[0.6.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.6.0
[0.5.6]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.5.6
[0.5.5]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.5.5
[0.5.4]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.5.4
[0.5.3]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.5.3
[0.5.2]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.5.2
[0.5.1]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.5.1
[0.5.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.5.0
[0.4.1]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.4.1
[0.4.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.4.0
[0.3.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.3.0
[0.2.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.2.0
[0.1.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.1.0
