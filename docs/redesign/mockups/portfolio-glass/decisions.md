# ClyTrade Portfolio Overview mockups — decisions

**Approved:** 2026-12-12
**Style direction:** Full
**Coverage:** Light, Dark and OLED; desktop 1440×900 and web mobile 390×844
**Visual direction:** One direction — neutral glass panels over a quiet field, chosen from five backdrop options. Candle horizon, contour field, ticker tape and single arc were considered and not approved.
**Screens:** Portfolio Overview — default state, desktop and web mobile, all three themes (six frames). Mobile is intentionally cut at the fold to show continuation; this is not clipping.
**Shots:**
- `docs/redesign/mockups/portfolio-glass/portfolio-glass-light-windows.png`
- `docs/redesign/mockups/portfolio-glass/portfolio-glass-light-mobile.png`
- `docs/redesign/mockups/portfolio-glass/portfolio-glass-dark-windows.png`
- `docs/redesign/mockups/portfolio-glass/portfolio-glass-dark-mobile.png`
- `docs/redesign/mockups/portfolio-glass/portfolio-glass-oled-windows.png`
- `docs/redesign/mockups/portfolio-glass/portfolio-glass-oled-mobile.png`

**Departures:** Glass surfaces (house-style Ban 2) and the first light-theme glass calibration.

## Backdrop

The approved backdrop is the quiet field: one oversized, soft upper-left pool over the project surface, a light paper scrim, and a vignette. No art, no grid, no candles, no ticker, no arc. The four backdrop layers stay separate and tokenized in `mockups.html` (`base`, `pool`, `scrim`, `vignette`) so the field can change without touching page content.

| Theme | Pool | Scrim | Vignette |
|---|---|---|---|
| Light | `rgba(28,27,31,.05)` → `.026` at 40%, clear at 72%; 70%×60% at 9% 25% | white/neutral paper veil, 5–12% | neutral edge falloff `rgba(28,27,31,.055)` from 62% |
| Dark | white `.075` → `.037` at 40%, clear at 72%; 70%×60% at 9% 25% | none | `rgba(7,7,10,.50)` from 40% |
| OLED | white `.055` → `.027` at 40%, clear at 72%; 70%×60% at 9% 25% | none | `rgba(0,0,0,.86)` from 26% |

Mobile keeps the same character with the pool at 96%×42% at 4% 17%, so it sits behind the header and hero rather than scaling to the full viewport height.

## Glass values

One blur tier: the panel blurs; sub-cards do not.

| Theme | Panel | Sub-card | Hover | Sheen (panel / sub) | Edge | Blur | Border | Lift |
|---|---|---|---|---|---|---|---|---|
| Light | `rgba(255,255,255,.60)` | `rgba(255,255,255,.48)` | `rgba(226,226,226,.68)` | `.30 / .30` | `.60` | `9px` + `saturate(115%)` | `1px #cac4d0` | panel `0 14px 36px rgba(0,0,0,.07)`; sub `0 2px 10px rgba(0,0,0,.12)` |
| Dark | `rgba(18,17,23,.14)` | `rgba(11,10,15,.10)` | `rgba(45,44,54,.26)` | `.03 / .025` | `.07` | `9px` + `saturate(115%)` | `1px #35333b` | panel `0 14px 36px rgba(0,0,0,.22)`; sub `0 2px 10px rgba(0,0,0,.12)` |
| OLED | `rgba(18,17,23,.14)` | `rgba(11,10,15,.10)` | `rgba(45,44,54,.26)` | `.03 / .025` | `.07` | `9px` + `saturate(115%)` | `1px #232328` | panel `0 14px 36px rgba(0,0,0,.22)`; sub `0 2px 10px rgba(0,0,0,.12)` |

### Recorded deltas

- Light uses a 60% panel fill and a 5–12% paper scrim instead of a heavy white veil.
- Dark and OLED keep the project surface tints beneath the glass rather than neutral gray.
- The allocation ramp is blue-only: Light `#1f4b7a → #35639c → #4f7dab → #6b96c0`; Dark/OLED `#7daeec → #5f92cb → #4b7aa8 → #3d648c`.
- OLED backdrop is dimmed to 73% of the Dark pool (`white .055/.027` vs `.075/.037`) with the tighter approved vignette.
- The hero is neutral glass (`.glass-panel`), not an opaque accent panel.

## Implementation

Implementation is deferred to a future ClyTrade version. On implementation, the ClyTrade Design record gains `- Glass: on` and records the Ban 2 departure for glass surfaces. No app code, tokens or components were changed in this pass.

## Verification

- Contrast checked behind every rendered text line box on text-free plates; every text role is at least 4.5:1. Worst any text role: Light **5.52**, Dark **5.42**, OLED **5.42** (the active tab label on its opaque accent fill). Worst text-on-glass, excluding opaque pills: Light **5.52**, Dark **6.42**, OLED **7.31**.
- Desktop page overflow is zero, horizontal scroll is zero, and the content geometry matches the approved frames (hero `160,221 1120×192`; four 92px cards).
- Mobile text layer matches the approved mobile frames (binary text-mask IoU 0.997/0.997/0.999); the same 57px vertical continuation is cut at the fold and there is no horizontal scroll.
- Fonts load locally (JetBrains Mono, Vazirmatn); no remote assets; shots are captured with animations and transitions disabled.

## Caveat

This is the first light glass calibration; no prior light reference screen exists. Treat the Light panel and scrim values as the baseline for future light surfaces rather than a previously proven reference.
