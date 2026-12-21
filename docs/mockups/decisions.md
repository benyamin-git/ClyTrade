# ClyTrade v1.0.0 onboarding mockups — decisions

**Approved:** 2026-12-15
**Style direction:** Full — Light / Dark / OLED, six accents, App/System font, glass on default (one glass-off comparison)
**Coverage:** desktop 1440×900 (web + Windows layout), mobile web 390×844, Android 411×891; English and Persian RTL
**Visual direction:** one cohesive direction — centered setup canvas (max-width ~896px), desktop top 5-step stepper, mobile compact progress, sticky Back/Continue footer
**Screens:**

- **Welcome** — brand, intro, language chooser (English / فارسی), local-first note, Skip setup, Get started.
- **Appearance** — live Light / Dark / OLED theme preview cards, six-accent grid, App / System font cards, Glass effects toggle; changes apply immediately.
- **Preferences** — one scrolling step with Trading defaults, Display, Market data and Interface grouped cards; account size and risk per trade blank by default with optional placeholders; inline validation error state disables Continue; language also appears in Interface; Windows-only close behaviour appears in the desktop Windows layout.
- **Data** — three selection cards (Start fresh, Load sample data, Import a backup) with inline detail panel and selected states.
- **Calculations** — four short concept cards covering price levels, risk priority, per-side fees and leverage/liquidation, plus an accent-panel worked example and Finish setup.

**Shots:**

- `shots/01-desktop-light-welcome.png` — desktop Light, Welcome
- `shots/02-mobile-light-welcome-fa.png` — mobile Light, Welcome, Persian RTL
- `shots/03-desktop-light-appearance.png` — desktop Light, Appearance
- `shots/04-desktop-dark-appearance.png` — desktop Dark, Appearance (teal accent)
- `shots/05-desktop-oled-appearance.png` — desktop OLED, Appearance (violet accent, System font)
- `shots/06-mobile-dark-appearance.png` — mobile Dark, Appearance top (theme cards)
- `shots/07-mobile-oled-appearance-lower.png` — mobile OLED, Appearance lower scroll state (accent, font, glass)
- `shots/08-desktop-light-preferences-error.png` — desktop Light, Preferences with Risk per trade validation error and disabled Continue
- `shots/09-desktop-oled-preferences-lower.png` — desktop OLED, Preferences lower scroll state (Display, Market data, Interface incl. Windows close behaviour)
- `shots/10-mobile-light-preferences.png` — mobile Light, Preferences top (Trading defaults with blank account size and risk per trade)
- `shots/11-mobile-light-preferences-fa.png` — mobile Light, Preferences lower state, Persian RTL (Display, Market data)
- `shots/12-android-dark-preferences-lower.png` — Android Dark, Preferences lower state (Market data, Interface)
- `shots/13-desktop-light-data-import-selected.png` — desktop Light, Data, Import a backup selected
- `shots/14-mobile-dark-data-sample-selected.png` — mobile Dark, Data, Load sample data selected
- `shots/15-android-light-data-start-fresh.png` — Android Light, Data, Start fresh selected
- `shots/16-desktop-light-calculator.png` — desktop Light, Calculations walkthrough
- `shots/17-mobile-light-calculator-fa.png` — mobile Light, Calculations walkthrough, Persian RTL
- `shots/18-mobile-dark-calculator.png` — mobile Dark, Calculations walkthrough
- `shots/19-desktop-light-appearance-glass-off.png` — desktop Light, Appearance with glass effects off

**Approved UI decisions:**

- Guided multi-step first-run setup with 5 steps: Welcome → Appearance → Preferences → Data → Calculations.
- Skip setup affordance stays visible; reopening from Settings is left to planning.
- Preferences is one scrolling step using grouped cards mirroring Settings.
- Data uses three selection cards with inline detail for the chosen option.
- Calculations uses concise concept cards plus a worked example strip; copy matches Decision 1 risk fallbacks, per-side fees and leverage/liquidation behavior.
- Existing Settings copy is reused for Appearance and Preferences fields; new onboarding copy is introduced for step titles, data descriptions and the Calculations summary (English + Persian on representative RTL screens).
- Glass effects on by default over the soft pool backdrop; one glass-off comparison is included.

**Departures:** none from the recorded Full design system. Notes: the brand mark in the mockups is a temporary text “C” tile placeholder pending the real app logo in implementation; “lower” shots show scrolled states of long steps with the step heading out of view; preference helper copy still reflects current Settings wording and the audit's copy corrections will be applied during planning.

---

# ClyTrade Portfolio holding card mockups — decisions

**Approved:** 2026-12-21
**Style direction:** Full — Dark mobile and Light desktop, blue accent, glass on
**Coverage:** mobile web 390×844 (Dark, English) and desktop 1440×900 (Light, English)
**Visual direction:** one cohesive direction — edit/delete icons at the end of the identity header row; Value + PnL on their own full-width line; Quantity / Avg cost / Price / Allocation in a full-width 2×2 grid on mobile (4 columns on desktop); notes span the full card width
**Screens:**

- **Mobile Dark — Portfolio overview (top)** — chrome, FilterBar, compact price status, hero summary, Holdings header and start of the BTC holding card.
- **Mobile Dark — Holdings (scrolled)** — BTC (live, loss, note), ETH (live, gain) and USDT (static at cost) cards showing the reorganised card in each state.
- **Desktop Light — Portfolio overview** — full page top state with the desktop 4-column metrics layout.

**Shots:**

- `shots/20-mobile-dark-portfolio.png` — mobile 390×844 Dark, Portfolio overview top
- `shots/21-mobile-dark-holdings.png` — mobile 390×844 Dark, Holdings cards
- `shots/22-desktop-light-portfolio.png` — desktop 1440×900 Light, Portfolio overview top

**Approved UI decisions:**

- Card actions (edit, delete) move to the end of the identity header row.
- Value and PnL sit on their own full-width line.
- Four metrics use a full-width 2×2 grid on mobile and 4 columns on desktop so values such as Price never truncate.
- Notes span the full card width.
- The card keeps the existing `glass-sub` feed-card surface and tokens.

**Departures:** none from the recorded Full design system. Notes: this pass lives in `docs/mockups/portfolio-card.html` with its own capture script (`shot-portfolio-card.mjs`) rather than overwriting the approved onboarding `mockups.html`; the mobile scrolled screen omits the page content above Holdings to show the card variants.
