# ClyTrade 0.13.x Roadmap

Temporary working checklist for the post-0.13.1 patch releases. Source: Docket
`clytrade` open issues (8) on 2026-12-17. Baseline: `v0.13.1` (`069cb60`).
Tick items as they ship and settle the matching Docket issue.

## 0.13.1 — UI & input polish (shipped)

- [x] **#34 Segmented control edge fill.** When the first or last option is selected, the active accent fill stops short of that end instead of reaching the track edge (`src/ui/components/SegmentedControl.tsx`).
- [x] **#31 Backdrop gradient balance.** Light theme is nearly pure white so the gradient is invisible; OLED gradient is too strong and should be subtler (`src/theme/themes/{light,oled}.css`).
- [x] **#30 Third-party notices.** Make the Data Controls text link an actual button, and add top spacing/safe-area inset when the notice opens so the first line clears the Android status bar (`DataControlsPage.tsx`).
- [x] **#29 Journal Overview header fit.** With filters active, the Filters button grows and pushes the trade count + Add trade onto another row. Remove the trade-count indicator on Overview only; leave the open/closed indicator on Stats alone.
- [x] **#27 Journal Stats time range.** Move the Time range control below the Filters button and the closed/open trade indicator.
- [x] **#28 Enter/Next across forms.** Calculations advances to the next input on Enter/Next on mobile keyboards; add the same behaviour to Preferences and onboarding (confirm whether all multi-field forms should share it).

## 0.13.2 — Documentation tab (shipped)

- [x] **#32 Docs as a top-level tab.** Move documentation out of Settings into its own tab: `Home` first with the existing card/button list as navigation, then each doc as a subtab. Update navigation/registry, i18n and docs that point to Settings → Documentation.

## 0.13.3 — Documentation rewrite (shipped)

- [x] **#33 Rewrite in-app docs content.** Gate on a full `/planning` session first. Aim for docs usable by traders with different styles and terminology; explain how the app is used and the formulas behind it; drop obvious tutorials (e.g. choosing a theme). Keep `src/docs/en/**` and `src/docs/fa/**` complete.

## 0.13.4 — Documentation follow-up (shipped)

- [x] Streamlined the seven in-app guides, removed Getting Started, moved calculator fallbacks and condensed markets/symbols plus filtering/stats into Other, and made display formulas fit mobile widths without horizontal scrolling.

## Open questions

- **#28:** resolved in 0.13.1 — applied to every multi-field form and filter sheet.
- **#33:** resolved in 0.13.3 — full `/planning` session completed and docs rewritten; Docket #33 remains open for owner review.
