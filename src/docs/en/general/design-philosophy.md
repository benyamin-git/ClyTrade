# Design Philosophy

**Fast and sleek. Opinionated but customizable.**

## Speed first

- The app opens on **Calculations**, not a dashboard. First-run onboarding explains the setup once, then goes there.
- The single live **Position Calculator** computes as you type; there is no Calculate button. Numeric inputs select their content on focus.
- Layouts stay compact: 40px desktop controls, 36px table rows, 48px touch targets, 64px desktop top bar. Pages scroll vertically; long lists/tables scroll inside their own region.

## Honest defaults and calculations

- A fresh install leaves **Account size** and **Risk per trade** blank; optional values can be set in Preferences and cleared again. The calculator risk field accepts an explicit amount; if blank it falls back in order: **Preferences risk per trade × account size**, then **one-eighth Kelly** when win rate and R/R are available. The Risk placeholder and a source hint show which fallback is active; account-based results hide when no account size exists.
- The fee is **per side** and charged on entry and exit. A blank fee hides fee-dependent outputs (size, margin, R/R, PnL, expectancy) with a hint while levels, leverage and liquidation still calculate. **Clear** restores current Preferences fee/maintenance defaults and leaves Risk blank.
- **Fees in risk** (Preferences) changes the journal's R denominator, not the display currency. Currency is display-only; there is no FX conversion.
- **Leverage** starts blank and falls back to the calculated maximum: the highest multiple of 5 whose isolated liquidation stays at least 20% beyond the stop. A manual leverage always wins and warns when it would liquidate before the stop.
- Direction is inferred from a valid stop (else target); wrong-side stop/target levels produce inline validation errors and no bogus distance.
- Every calculation lives in pure, tested modules; invalid input returns `null`, never throws. The canonical formula and limits are documented in **Position Calculator**.

## Local-first and privacy

- No account, server or sync. Data lives in IndexedDB, exportable as schema v4 backups at any time.
- Optional Binance/CoinGecko price requests happen only when price fetching is enabled; the optional CoinGecko key stays on-device, is masked in Preferences, excluded from backups and only included in the app-private background snapshot while monitoring is on.

## Surfaces, themes and accessibility

- Three themes — Light, Dark and OLED — with **pure-grey** neutral surfaces independent of six accent palettes; accents color primary/secondary/tertiary roles. App font (JetBrains Mono + Vazirmatn) or System font. Theme, accent, font and glass apply before first paint and are stored locally/backed up.
- Glass effects is on by default with one blur tier on panels/chrome/sheets and fill/sheen-only inner surfaces; switches, previews, code, table headers and chart marks stay solid. A Settings toggle renders opaque surfaces.
- **Known glass limitation (M-39):** some light-theme semantic PnL/accent text on translucent glass can fall slightly below AA contrast; glass colors/look are intentionally untouched, and turning glass off is the high-contrast opaque path. Opaque controls use a 3:1 control-outline token; glass-on keeps the subtler hairline. Canvas/browser zoom is intentionally locked (accepted H-12 exception).
- Accessibility floor includes skip link, route title/focus/announcements, error boundary, modal stack with top-only Escape/Tab, named radiogroups, described groups, forced-colors focus outlines, Markdown tables/code, and an automated multilingual theme a11y gate.

## Documented reasoning

Every feature has in-app docs explaining how and why. The maintainer makes product decisions; see **AI Usage** for how the code and documentation are produced and verified, and the third-party notices for bundled fonts/dependencies.
