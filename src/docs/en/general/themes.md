# Themes

## What ships

- **Light** — soft neutral surfaces for bright environments.
- **Dark** — the default dark palette for low-light use.
- **OLED** — pure-black surfaces for night sessions.

Pick one in Settings → Themes. Each theme appears as a preview card painted with
its real surface and accent colors, so you can compare them without applying
one first. The active card is outlined and checked. Until you pick a theme, the
app follows the operating system's light or dark setting and reacts when it
changes while the app is open. OLED is never chosen automatically; pick it
yourself. Once you pick a theme it is stored locally and always wins. Either way
the theme is applied before the first paint, so there is no flash of the wrong
theme when the app opens.

Older installs migrate automatically: Material Light, Material Dark and Black
Night become Light, Dark and OLED.

## Accent colors

**Blue** is the default. You can also pick Teal, Green, Orange, Rose or
Violet. An accent is a complete tonal palette, not a single color: it recolors
the primary, secondary and tertiary families and tints the surfaces,
containers, outlines and text with the accent's hue. The accent row shows a
three-color triad for each option and checks the active one. Light and Dark get
the full treatment; OLED keeps its pure-black surfaces and only takes the accent
families, so the OLED theme stays OLED.

Like the theme, the accent is stored locally and applied before the first
paint. Removed accents migrate: Purple becomes Violet, Lime becomes Green and
Amber becomes Orange.

The theme, accent, font and glass preference are included in backups (`data.ui`),
so restoring on another device keeps the same look.

## Font

Settings → Themes also chooses the interface font. **App font** is the default:
JetBrains Mono for Latin and UI text and Vazirmatn for Persian, both bundled
with the app. **System font** follows the platform UI stack and keeps the same
scale, weights and hierarchy. Code blocks and formulas always use the bundled
monospace font.

The app font is the safer default for a trading journal: its fixed-width digits
keep prices, quantities and PnL columns aligned. System font can feel more
native on a phone or desktop; where the platform offers tabular figures, the
columns stay aligned there too. The choice is stored locally and included in
backups.

## Glass

**Glass effects** is on by default. A quiet field — a centered cool pool, a
vignette and a fine static grain — sits behind the app; summary panels blur it
and feed, holding and analytics cards are lightly tinted. In Light the pool
gives the white panels something to separate from and the grain smooths the
fade's steps, so the glass still reads on a bright screen. The top bar, the
section tabs and the navigation drawer are glass as well, all over the same
field. The top bar and section tabs float over the scrolling page as one frosted
layer: content blurs past beneath them, while the smoked fill keeps the title
and tabs readable. When both bars are present they share the same material and
are separated only by a thin divider; the chrome stack casts one soft shadow
onto the page. In OLED the top bars use a black fill so they blend into true
black. Page cards — calculator inputs and results, settings sections and other
grouped panels — are glass too, and so is every sheet and dialog, including the
filter sheet and the sample-data confirmation. Segmented tracks and form fields
use the same smoked fill, sheen and hairline top edge as the feed cards, so they
read as part of one material; open dropdown menus float above the form as the
same smoked glass. Chips, tonal buttons and badges keep the lighter tint and
sheen. Switches, theme previews, code blocks and chart tooltips stay solid so
state and code remain readable. The drawer's labels use the full `on-surface`
colour so they stay legible over whatever page sits behind the scrim.

Turn it off in Settings → Themes to hide the backdrop and render every glass
surface as an opaque theme panel. The layout, colours and typography stay the
same; only the translucency and blur go away. The choice is stored locally and
included in backups.

## Why it works this way

- **Color roles, not hex values.** Every component uses Material Design 3 roles
  (`surface-container`, `on-surface-variant`, `outline`, …). Adding a new theme
  means writing one small CSS file, not touching components.
- **Accents are a curated palette, not a free color picker.** Each preset ships
  tones that keep text and containers readable across light, dark and OLED. A
  free picker can produce a primary that makes `on-primary` text illegible.
- **Palettes are derived, not hand-picked.** Each accent is one seed hue and
  chroma in OKLCH. Secondary sits at 28% of the seed chroma, tertiary is
  rotated 60 degrees, and every role is generated at a fixed lightness. If the
  result leaves the sRGB gamut the chroma is halved until it fits. Surfaces
  keep the theme's exact lightness and chroma with the accent's hue, which is
  how a single seed stays coherent everywhere without hand-tuning hundreds of
  values.
- **Semantic colors never change.** Profit, loss and error keep their meaning
  no matter which accent is active.
- **Density is part of the theme contract.** Spacing and control sizes are
  tokens too, so the 40px controls grow to 48px targets on touch devices
  without a redesign.
