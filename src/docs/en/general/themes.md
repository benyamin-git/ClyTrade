# Themes

## What ships

- **Light** — soft pure-grey neutral surfaces for bright environments.
- **Dark** — the default dark palette for low-light use.
- **OLED** — pure-black surfaces for night sessions.

Pick one in Settings → Themes. Each theme is shown as a preview card painted with its real surface and accent colors; the active card uses a selection-card treatment (`primary-surface` fill, `primary-line` border and a check icon) rather than a solid primary fill, so the live preview stays readable. Until you choose a theme the app follows the OS light/dark setting and reacts while open; OLED is never chosen automatically. Explicit choices are stored locally and applied before first paint; older Material Light/Dark and Black Night values migrate to Light/Dark/OLED.

## Pure-grey surfaces and accent roles

Surfaces and neutral rungs are house pure greys and are **independent of the accent**. The accent palette recolors the primary, secondary and tertiary role families (text, filled controls, borders, charts and feature panels); it does not tint neutral surfaces, container rungs or outlines. **Blue** is the default; Teal, Green, Orange, Rose and Violet are alternatives. Each accent is one seed hue/chroma in OKLCH with derived secondary/tertiary roles and gamut clipping; the preview shows a triad and checks the active accent. Legacy Purple/Lime/Amber migrate to Violet/Green/Orange. Theme, accent, font and glass are stored locally and included in backup `data.ui`, so restores reproduce them.

## Font

**App font** is the default: bundled JetBrains Mono Variable for Latin/UI text and Vazirmatn Variable for Persian. **System font** follows the platform stack while keeping the same scale and hierarchy. Code blocks and formulas always use the bundled monospace font. Choose in Settings → Themes or first-run Appearance; the choice is stored locally and in backups.

## Glass and accessibility limits

**Glass effects** is on by default: a quiet field with a centered cool pool, vignette and static grain sits behind the app; summary panels and sheets blur it; feed cards, rows, fields, segmented tracks, chips and chrome use fill/sheen recipes without nesting a second blur. Switches, theme previews, code blocks, table headers, chart tooltips and data marks stay solid. The **Glass effects** toggle in Settings → Themes turns all glass surfaces into opaque theme panels without changing layout, colors or typography.

Known limitations (documented, not hidden):

- **M-39 glass contrast**: on translucent glass, some light-theme semantic PnL colors and accent primary text can fall slightly below strict AA contrast; glass tokens and look are intentionally not retuned. Turning **Glass effects** off uses opaque surfaces and restores stronger contrast; use opaque mode or system high-contrast settings if you need maximum legibility.
- **Opaque control borders**: with glass off, form fields, segmented tracks and unchecked switches use an opaque control outline token (`--app-control-outline`) guaranteed at least 3:1 against adjacent opaque surface rungs in Light, Dark and OLED. With glass on, control edges keep the subtler `outline-variant` hairline as part of the approved glass look.
- Keyboard accessibility, focus visibility (including forced-colors), reduced motion and reduced transparency fallbacks are supported; canvas/browser zoom is intentionally locked in this release (accepted H-12 exception).

## Why it works this way

Color roles rather than raw hex keep themes and accents systematic. Pure-grey surfaces let semantic profit/loss/error colors and accent roles stay unambiguous. Density is part of the contract: 40px desktop controls grow to 48px touch targets via tokens. Glass is a deliberate visual direction with known contrast trade-offs; opaque mode is the accessibility-focused alternative.
