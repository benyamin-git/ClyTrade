# ClyTrade UI redesign — implementation plan

**Status:** Approved and implemented for v0.7.0. The page structure still holds;
v0.9 (2026-12-04) rebuilt the visual layer to the current design-skill house
style. See the v0.9 section in `decisions.md`.

**Sources of truth:** `docs/redesign/decisions.md`, the built mockups under `docs/redesign/mockups/`, and the current implementation under `src/`.

**Approval:** Approved 2026-11-30. This document remains the implementation contract; the shipped behavior is described below.

## 1. Goal and guardrails

Implement the ten chosen directions page by page without changing the product model:

- Keep every existing capability: create/edit/delete, filtering, sheets, empty states, alerts, background controls, backup/restore, sample data, documentation reader, themes and accents.
- Keep the app shell, MD3 tokens, Light/Dark/OLED themes, six accents, built-in sample data and the existing PWA/Windows/Android wrappers.
- Review at **390 × 844** and **1440 × 900** (32 px Windows title bar), Dark + Blue. Check every theme and accent before sign-off.
- Mobile targets are 48 px; desktop targets are 40 px. Use logical CSS utilities (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`); never physical `left`/`right`.
- All new user-facing copy lands in **both** `src/i18n/en.ts` and `src/i18n/fa.ts` with identical keys and placeholders. Persian copy uses Latin digits and the existing date/label conventions.
- **Do not modify** `src/calculations/**`, the Dexie schema, repositories, or `sampleData.ts`. The only alert rules/events used for review are representative design data and stay out of the sample data.
- Do not hand-edit generated files (`public/icons/`, `public/splash/`, `src/theme/accents.css`, `src-tauri/icons/**`, `screenshots/**`).
- Nothing is committed unless explicitly requested. Each phase below is sized to be one commit.

## 2. Approved directions

| Page                     | Chosen direction            | Main move                                                                     |
| ------------------------ | --------------------------- | ----------------------------------------------------------------------------- |
| Journal → Overview       | Option 3 — Snapshot header  | All-time KPI snapshot above a status-filtered, carded trade list              |
| Journal → Stats          | Option 2 — Curve first      | Full-width equity curve, five-cell performance strip, full-width PnL panel    |
| Portfolio → Overview     | Option 2 — Allocation first | Value/PnL/cost hero with allocation bar, value-ordered holdings list          |
| Portfolio → Stats        | Option 4 — Portfolio map    | Treemap + merged allocation card with bar, list and total row                 |
| Alerts                   | Option 1 — Triage inbox     | Activity first, review default when reviews exist, compact rules below        |
| Calculations             | Option 2 — Answer first     | R/R + required-margin hero, grouped Position/Levels/Edge results              |
| Settings → Preferences   | Option 1 — Grouped defaults | Trading defaults / Display / Market data / Interface, centered                |
| Settings → Themes        | Option 1 — Theme gallery    | Richer previews, accent triads, active checks, centered                       |
| Settings → Data Controls | Option 4 — Restore flow     | Page note, numbered Restore steps, mode cards, isolated Danger zone           |
| Settings → Documentation | Option 4 — Start here       | Featured Getting Started card, Basics trimmed to three docs, two-column index |

## 3. Decisions that need explicit confirmation

These are the only places where the approved option interacts with an existing rule or where the mockup and the app's semantics differ. The rest of the plan follows the mockups and decisions directly.

### 3.1 Journal Overview snapshot is all-time; the status control filters only the list

**Proposed:** The snapshot card is always computed from **all** trades, independent of filters. It is labelled **All trades** and shows the total count, net PnL, win rate, average R and open risk. The new status segmented control and the status section inside the filter sheet both edit the same `filters.status` state and narrow only the list. The control counts reflect the other active filters but not the status itself.

**Why:** Option 3 is a context header: "how am I doing overall" above "what matches my current cut". The mockup labels it All trades and shows 18 total, so a filtered snapshot would be misleading.

**Consequences to approve:**

- This is a second deliberate exception to the "one Filters button" rule. The existing Journal Stats time-range control remains the first. Update `AGENTS.md`, `src/docs/en/general/filtering.md` and `src/docs/fa/general/filtering.md` to record both exceptions and explain that the status control shares the sheet's state.
- Update `src/docs/en/general/journal.md` and `src/docs/fa/general/journal.md`: the snapshot is all-time; the list and Stats follow filters. The current doc says totals follow the filtered set, so it must not stay contradictory.
- The filter badge still counts status as an active group; choosing Closed in either place highlights the same filter.

If you want the snapshot to follow filters instead, say so; the label and the doc changes would change accordingly.

### 3.2 Open risk uses the existing risk definition, not the mockup's $240.00

**Proposed:** Sum `TradeRow.metrics.riskAmount` for open trades that have a stop. This honors the current **Fees in risk** preference. With the default "Included", the sample snapshot will show **$246.35**, not the mockup's **$240.00** (which is risk excluding fees). This is the correct app value; do not hard-code the mockup figure.

- Stopless open trades have a `null` risk amount. Exclude them from the dollar sum and show a second hint such as **"2 positions · 1 without stop"** when needed. Add a `journal.snapshot.withoutStop` key.
- Put the aggregation in a feature helper, `src/features/journal/logic/journalSnapshot.ts`; do **not** add it to `src/calculations/**`. Add `journalSnapshot.test.ts` for fees included/excluded, stopless opens, no opens and empty rows.
- Snapshot net PnL, win rate and average R come from the existing `calculateJournalStats` over all rows; average R is per closed trade.

### 3.3 Alerts opens on Needs review when review events exist

**Proposed:** `AlertActivity`'s initial scope is `review` when the loaded event set contains any review event; otherwise `all`. The scope is initialized once, not re-selected when new events arrive. The user can still switch to Unread or All. This is what Option 1's triage inbox implies.

**Consequences to approve:**

- This is a behavior change from today's `all` default.
- Update `src/docs/en/general/alerts.md` and `src/docs/fa/general/alerts.md`: Activity is first, and it opens on Needs review when there is something to review; otherwise it opens on All.
- Update the `clears all history` test to select All before asserting both seeded events. Add a test for the review default and for the fallback to All when there are no reviews.

If you want to keep All as the default, only the section reorder and compact rules remain from Option 1.

### 3.4 Portfolio mobile rows keep row-tap edit and explicit delete, and drop the pencil

**Proposed:** On mobile, tapping the row opens the edit sheet; the delete icon stays. On desktop, both edit and delete icons stay. This is the approved Option 2 and matches the mockup. The row's main area is a real button, so keyboard users can still edit; the delete button is a sibling, not nested inside the row button.

### 3.5 Journal Stats period placement

The approved mockup puts the period label beside net PnL in the equity-curve header, with the closed/open count and date range in the footer. This plan follows the mockup. It does not add a new time-range control: the existing inline toolbar control stays, and the existing filter-sheet section stays in sync. If you intended the period label itself to live in the footer, that is a one-line layout change.

## 4. Cross-page foundations

### 4.1 Shared UI changes

**`src/ui/components/Stat.tsx`**

Add an optional `wrap?: boolean` prop (default `false`). When true, the value and hint use `whitespace-normal break-words` instead of `truncate`. Existing callers are unchanged. Use it for:

- the five-cell Journal Stats strip (average win/loss and best/worst values);
- the calculator group cards (distance values such as `1,234.56 · 2.34%`).

No other shared primitive is required.

**New `src/features/portfolio/components/PortfolioAllocationBar.tsx`**

A read-only 100% stacked bar shared by Portfolio Overview and Portfolio Stats:

```ts
export interface PortfolioAllocationSegment {
  id: string
  label: string
  value: number
  sharePercent: number
  color: string
}

export interface PortfolioAllocationBarProps {
  segments: readonly PortfolioAllocationSegment[]
  label: string
  className?: string
}
```

- Render a `div` with `role="img"` and an `aria-label` listing every segment as `"BTC 47.7%, ETH 20.1%, …"`.
- Render segments as `span` elements with `flexGrow: sharePercent`, `flexBasis: 0`, the semantic color, and a thin outline/ring for contrast.
- Wrap in `dir="ltr"` so allocation order stays left-to-right in Persian.
- Return nothing when there are no positive segments. Do not add a tooltip; the visible legend/list and the accessible table carry the data.

**New `src/features/portfolio/components/portfolioColors.ts`**

Move the current `PIE_COLORS` order here, unchanged, as semantic CSS-variable values:

```
primary, tertiary, secondary, primary-container, tertiary-container, secondary-container
```

`portfolioColor(index)` returns the value with the existing fallback. The same color index is used by the overview dots, the overview bar, the stats bar and the stats legend. The colors are assigned after sorting by value descending, so the largest holding is always the primary color.

**New `src/features/portfolio/components/PortfolioTreemap.tsx`**

Use the installed Recharts `Treemap` (no new dependency) with a custom cell renderer:

```ts
export interface PortfolioMapItem {
  id: string
  symbol: string
  value: number
  pnl: number
  sharePercent: number
}

export interface PortfolioTreemapProps {
  items: readonly PortfolioMapItem[]
  currency: string
  label: string
}
```

- Size is `value`; color is `pnl` (profit / loss / neutral), not the allocation palette.
- Fill with semantic profit/loss tokens at a low opacity; neutral uses `surface-container-high`. Add an outline for separation. The map is deliberately a PnL view; the allocation colors live in the adjacent card.
- Render labels only when a cell is large enough (roughly 64 × 40 px): symbol and value. Small cells rely on the legend/list and the screen-reader table.
- Wrap in `dir="ltr"`, `role="img"`, with the passed label. Keep a visually hidden table nearby with the full values; do not put the only copy of the data inside the SVG.
- Handle one item, zero-value items and duplicate symbols by keying on asset id; no duplicate-key warnings.

**New `src/features/settings/components/ImportModeCards.tsx`**

A local radio-card group for Data Controls:

```ts
export interface ImportModeCardsProps {
  value: ImportMode
  onChange: (mode: ImportMode) => void
  disabled?: boolean
}
```

- `role="radiogroup"` with `aria-label={t('data.import.modeAria')}`.
- Two buttons with `role="radio"`, `aria-checked`, roving `tabIndex`, `aria-label` equal to Merge/Replace, and `aria-describedby` pointing at the visible description.
- Keyboard: Arrow Left/Right (RTL-aware), Arrow Up/Down, Home and End; Space/Enter selects. This mirrors `SegmentedControl`'s behavior.
- Cards, not pills: title, short description, selected border/background and a check. The hidden file input and the existing `mode` state stay unchanged.

**Settings centering**

Add `mx-auto` to the inner `max-w-4xl` wrapper on Preferences, Themes, Data Controls and Documentation. Do not change the column width or introduce a rail. The Preferences footer note moves above the cards; the version line stays at the bottom. The Themes footer note moves above the cards. Data Controls gets the new page note at the top.

### 4.2 i18n

- Add every key in section 6 to `en.ts`, then mirror it in `fa.ts`. Keep placeholders identical.
- New Persian copy is authored to the same meaning, with Latin digits and the existing Persian UI conventions. Do not copy English strings into `fa.ts`.
- Run `npm run typecheck` and the dictionary parity test after each page phase.
- Do not change the docs registry counts. Documentation filtering happens in the page, not in `src/docs/registry.ts`.

### 4.3 Documentation updates

Application UI changes that alter documented behavior require both locales:

- `AGENTS.md`: amend the filter rule with the Journal Overview status-control exception and the all-time snapshot scope. Update the Alerts section to note the review default.
- `src/docs/en/general/filtering.md` + `src/docs/fa/general/filtering.md`: two deliberate exceptions (Journal Stats time range, Journal Overview status); status control shares the sheet; snapshot is all-time.
- `src/docs/en/general/journal.md` + `src/docs/fa/general/journal.md`: snapshot scope, status control, curve-first Stats, five-cell strip.
- `src/docs/en/general/alerts.md` + `src/docs/fa/general/alerts.md`: Activity first; review default when reviews exist.
- `src/docs/en/general/portfolio.md` + `src/docs/fa/general/portfolio.md`: allocation-first overview, value ordering, portfolio map and total row. Explain the "why": allocation is the first question on the overview; the map shows both size and PnL in one place.
- `src/docs/en/calculators/overview.md` + `src/docs/fa/calculators/overview.md`: answer-first hero and the Position / Levels / Edge grouping.
- Review `data-and-backups.md` only if it refers to the visible Import card label; the Restore flow changes the label, not the behavior. Do not rewrite the backup semantics.

### 4.4 Tests, scripts and generated assets

- Update existing tests rather than weakening assertions. Use `within` on the new cards/rows and `getAllByText` where the mockup intentionally repeats a value.
- `scripts/a11y.mjs`: change the Portfolio Stats ready selector from `Unrealized PnL by asset` to `Portfolio map`; keep the other routes and theme/device matrix.
- `scripts/screenshots.mjs`: same Portfolio Stats selector update; Journal Stats still uses the time-range radio but now has one control; verify no ambiguous `All` selector.
- Regenerate `screenshots/desktop/*.png` with `npm run screenshots` after the UI is final; never hand-edit PNGs. Review README captions/alt text only if they name removed content.
- Run `npm run a11y` after the pages are implemented and fix serious/critical findings. Spot-check every accent for allocation-dot/segment contrast, especially light theme.

## 5. Page implementation

### 5.1 Journal → Overview (Option 3)

**Files**

- `src/features/journal/pages/JournalOverviewPage.tsx`
- New `src/features/journal/components/JournalTradeList.tsx`
- New `src/features/journal/logic/journalSnapshot.ts` + `journalSnapshot.test.ts`
- `src/features/journal/components/JournalFilterSheet.tsx` unchanged; it continues to own the status section and shares `filters.status`.

**Layout**

1. `FilterBar` with Filters, the filtered trade count and Add trade (unchanged controls).
2. Snapshot `Card`:
   - header label **All trades**, actions **{{count}} total** (all rows);
   - KPI grid: Net PnL + closed count; win rate + `W / L`; average R + **Per closed trade**; open risk + **{{count}} positions** and, when needed, **{{count}} without stop**.
   - 2 columns on mobile, 4 on desktop. Use local `SnapshotKpi` markup, not `Stat`, so the longer open-risk hint can wrap without truncation.
3. Status `SegmentedControl` below the snapshot: All / Open / Closed, with counts. Full width under `sm`, 480 px max on desktop. It reads and writes `filters.status`.
4. `Card` titled **Recent trades**, actions **Newest first**; the list scrolls inside the card while the snapshot and control stay put. The empty state is the existing Add-first / Clear-all pair.

**Data**

```ts
const rows = toTradeRows(trades, preferences.feesInRisk)
const snapshot = calculateJournalSnapshot(rows)
const otherFiltered = filterTrades(rows, { ...filters, status: 'all' })
const filtered = filterTrades(rows, filters)
```

`calculateJournalSnapshot` returns:

```ts
interface JournalSnapshot {
  stats: JournalStats // calculateJournalStats over all rows
  openRisk: number // sum of non-null riskAmount on open rows
  openPositions: number // open rows with a stop
  openWithoutStop: number // open rows without a stop
}
```

- `stats.netPnl`, `winRatePercent`, `wins`, `losses`, `averageR`, `closed`, `open` feed the snapshot.
- `openRisk` follows the Fees-in-risk preference; no new math in `src/calculations/**`.
- Status counts come from `otherFiltered`, so other filters narrow the counts but the selected status does not.
- The snapshot does **not** follow filters (section 3.1).

**`JournalTradeList`**

- A `<ul>` of `<li>` rows. Each row has a primary `<button type="button">` containing the main content and opening the edit sheet; the Edit/Delete `IconButton`s are siblings, never nested. This replaces `DataTable` and makes the row keyboard-operable.
- Open rows show symbol, open chip, side/leverage/opened, entry, target/stop, size, and the edit/delete actions. Closed rows show symbol, side/leverage/opened, entry → exit, size, net PnL and R.
- Keep tags, auto-close tag and notes behavior; row-tap edit and the explicit actions remain. Use `journal.targetStop` for the target/stop line.
- Desktop is a carded list with aligned columns; mobile is a three-line row. Keep the chevron decorative; do not let it replace the action buttons.
- `EmptyState` is passed in by the page; the list itself does not own the Add/Clear actions.

**Tests**

- Replace `.closest('tr')` with the row's `li`/listitem in the status and auto-close tests.
- Add: snapshot values from mixed open/closed trades; open risk with fees included/excluded; stopless hint; status control filters the list but not the snapshot; status control and sheet stay in sync.
- Keep the existing market/search/clear tests; the custom list must keep symbols findable.

### 5.2 Journal → Stats (Option 2)

**Files**

- `src/features/journal/pages/JournalStatsPage.tsx`
- `src/ui/components/Stat.tsx` (`wrap` prop)

**Layout**

1. `FilterBar`:
   - range `SegmentedControl` as `leading`, full width on mobile and auto on desktop;
   - Filters and the **closed / open** count below the range on mobile, same row on desktop;
   - one inline time-range control; the existing time-range section in the filter sheet remains and stays synced. Do not add a third instance.
2. Equity curve `Card`, full width and first:
   - header: **Equity curve**; actions: period label (**Last 30 days** etc.) and net PnL;
   - chart height ~320 px mobile / 384 px desktop; keep the existing sr-only table;
   - footer: closed/open count and the curve's first–last date range.
3. Five-cell performance strip (`Card` without a title; 2 columns mobile, 5 desktop):
   - Win rate + `W / L`;
   - Profit factor;
   - Average R + **Per closed trade**;
   - Average win / loss, split into profit/loss spans, hint **{{count}} closed trades**;
   - Best / worst, split spans, hint **Closed trades**.
   - Net PnL is no longer in the strip; it lives in the curve header. All six existing stats remain visible.
4. PnL per trade `Card`, full width below; keep the existing chart, bars and sr-only table. Actions: **Trade {{start}}–{{end}}**.

**Data**

- No math changes. Continue using `calculateJournalStats`, `buildEquityCurve`, `filterTrades` and the existing `statsRows`/`curve`/`pnlBars`.
- Use full `formatCurrency` (not compact) for the strip and curve header so the values match the mockup. Keep compact notation on chart axes/tooltips where it already helps.
- Tone: profit/loss for non-zero; default for zero and null. Do not paint a null profit factor red.
- The count appears in the toolbar and the curve footer intentionally; tests must scope it.

**Tests**

- Update the `findByText(/1 closed/)` assertions to scope the toolbar or curve card, because the count now appears in both.
- Update money assertions to tolerate the split win/loss spans; use `within` the strip.
- Add: curve header period/net; five cells present; average R hint; the inline range control is a single radiogroup while the sheet is closed; range change updates the curve footer; sheet reset still restores the preference default.
- Keep the filtered-empty, currency and market/outcome tests.

### 5.3 Portfolio → Overview (Option 2)

**Files**

- `src/features/portfolio/pages/PortfolioOverviewPage.tsx`
- New `src/features/portfolio/components/PortfolioHoldings.tsx`
- New `src/features/portfolio/components/PortfolioAllocationBar.tsx`
- New `src/features/portfolio/components/portfolioColors.ts`

**Data**

```ts
const filteredRows = filterAssets(rows, filters)
const inputs = toPortfolioInputs(filteredRows) // valid-only
const totals = calculatePortfolioTotals(inputs)
const allocation = buildAllocation(inputs)
```

- Build allocation from valid inputs only; keep `totals.assets` as the valid count (do not use `filteredRows.length`).
- Sort a **copy** of allocation slices by value descending, then symbol ascending for ties. Assign `portfolioColor(sortedIndex)`.
- Map asset id → `{ sharePercent, colorIndex }`; sort display rows by `metrics.value` descending, invalid rows last, then symbol. Never mutate `filteredRows`.
- Total cost/return/asset count come from existing `calculatePortfolioTotals`; no new calculations.

**Layout**

1. `FilterBar` + Add asset.
2. Hero `Card`: total value (with **{{count}} assets** hint), unrealized PnL + return, total cost; allocation header **Allocation** + **Largest first**; `PortfolioAllocationBar` under the hero.
3. Holdings `Card` titled **Holdings**:
   - Desktop row, six columns: asset (dot + symbol/name + quantity @ avg cost + market), price + status, value, PnL + %, allocation share, edit/delete.
   - Mobile row: three lines with dot, value, quantity/avg cost, price status, PnL/%, allocation share, delete; row tap edits. No pencil on mobile.
   - Price status: fresh/stale provider time as today; manual assets show **Manual** instead of a fetch time; no price shows **at cost**; auto-priced assets with no symbol show **No live price**.
   - PnL/percent: positive profit, negative loss, exactly zero neutral. Flat positions must not look green.
   - Invalid rows keep their place at the end and show dashes; no allocation dot/share.
4. Existing empty states, filter sheet and delete sheet stay.

**`PortfolioHoldings`**

- Props: `rows`, `allocationById`, `prices`, `now`, `currency`, `onEdit`, `onDelete`, `empty`.
- Primary row button opens edit; action buttons are siblings. This preserves row-tap editing and keyboard access without nesting buttons.
- Use asset id as key. Do not add a sort control; **Largest first** is a label, not a button.
- Add a ring/border to allocation dots for contrast; never rely on color alone for the share value.

**Tests**

- Update duplicate `$300.00` assertions because the hero now shows total value and total cost; scope to the hero or use `getAllByText`.
- Add: value ordering; allocation shares sum/match sorted values; manual asset shows **Manual** and no `<time>`; flat PnL has neutral classes; invalid asset is last and excluded from the count.
- Keep automatic-price, stale, non-crypto, filter, empty and delete tests. Replace any `tr` row queries with listitem/row queries.

### 5.4 Portfolio → Stats (Option 4 + merged allocation bar)

**Files**

- `src/features/portfolio/pages/PortfolioStatsPage.tsx`
- New `src/features/portfolio/components/PortfolioTreemap.tsx`
- Reuse `PortfolioAllocationBar` and `portfolioColors`

**Layout**

1. `FilterBar`.
2. Summary strip: `Card` with no title, four cells (total value, total cost, unrealized PnL, return + asset count). Remove the redundant **Portfolio** card title.
3. Two-up region, `lg:grid-cols-12`:
   - **Portfolio map** (`lg:col-span-7`): title, hint **Size = value · Color = unrealized PnL**, treemap, sr-only PnL-by-asset table. Keep the existing `portfolio.stats.pnlByAsset` string as the table caption.
   - **Allocation** (`lg:col-span-5`): `PortfolioAllocationBar`, dotted legend list with symbol, share, value and PnL, then a **Total** row with total value and PnL. Keep the sr-only allocation table.
4. Valuation note unchanged.
5. Mobile stacks map then allocation; no horizontal scroll.

**Data**

- `inputs = toPortfolioInputs(filteredRows)`; `totals` and `allocation` as today.
- Sort allocation by value descending for the bar, map and legend; map by asset id.
- `mapItems` carry `{ id, symbol, value, pnl, sharePercent }`. Use `metrics.pnl` for each valid row.
- `pnlData` for the accessible table is sorted by absolute PnL descending (impact), while the visible legend follows allocation order. The map is a value map, not a PnL ranking.
- Remove the Pie, Bar and related chart imports from this page. Do not keep dead `PIE_COLORS`, `tooltipStyle` or `formatCompact` imports.
- Total row uses `portfolio.stats.total`; the total values are the same filtered totals as the summary.

**Tests**

- Update `$900.00` / `$850.00` assertions to tolerate the summary and total row; scope with `within`.
- Add: portfolio map present; legend has share/value/PnL; total row; map uses asset-id keys (two same-symbol holdings); invalid rows excluded from totals/map; flat PnL neutral.
- Keep asset-count, filtered-empty, duplicate-key and nothing-to-analyze tests.
- Update `scripts/a11y.mjs` and `scripts/screenshots.mjs` ready text to **Portfolio map**.

### 5.5 Alerts (Option 1)

**Files**

- `src/features/alerts/pages/AlertsPage.tsx`
- `src/features/alerts/components/AlertActivity.tsx`
- `src/features/alerts/components/AlertRuleList.tsx`

**Layout and behavior**

- Keep `AlertStatusLine` and its details sheet/background card first.
- Move the Activity `<section data-testid="alerts-activity">` above the rules `<section data-testid="alerts-rules">`. Keep the Activity header actions (Mark all read, Clear history) and review badge.
- `AlertActivity` initial scope: `events.some(isReviewEvent) ? 'review' : 'all'`. Initialize once; do not auto-switch later.
- When the scope is `review`, lay review cards two-up on desktop (`lg:grid-cols-2`); keep the single-column list for All/Unread so history rows stay full width.
- Convert `AlertRuleList` cards to compact rows: icon, symbol, mode/paused, level/value, current price, distance, last fired/reference, actions. Two columns on desktop, one on mobile. Keep every existing field, action label and the trade rows; no new copy.
- Keep the status sheet, refresh cooldown, background controls, rule form, delete sheet, clear-history sheet and review actions unchanged.
- No representative alert data is added to `sampleData.ts`.

**Tests**

- Add: Activity appears before rules in the DOM; review events open in Needs review; no review events open in All.
- Update `clears all history`: click All before asserting two listitems. Keep the clear/cancel/mark-read/delete tests.
- Confirm rule edit/toggle/delete and trade-row edit still work with the compact rows.

### 5.6 Calculations (Option 2)

**Files**

- `src/features/calculations/pages/CalculatorPage.tsx`
- `src/ui/components/Stat.tsx` (reuse `wrap`)
- No changes to `logic/positionCalculator.ts` or `logic/calculatorInputs.ts`.

**Layout**

1. Header unchanged (title, subtitle, help).
2. Answer hero above Inputs, rendered only when the result has a hero value:
   - header **Results** + direction chip (Long/Short) when non-null;
   - large R/R (primary) and Required margin;
   - each value only when non-null. Do not print an empty label.
   - The hero is the single `role="status" aria-live="polite"` region. Group cards are static so screen readers do not hear all twelve fields on every keystroke.
3. Inputs `Card`:
   - 2-column grid on mobile, 4 on desktop; keep the existing field order;
   - keep the existing Enter-to-next behavior and the Clear footer; DOM order stays risk → entry → target → stop → fee → leverage → maintenance → win rate.
4. Results groups below Inputs, `lg:grid-cols-3`:
   - **Position**: Notional, Unit size;
   - **Levels**: Stop distance, Target distance, Liquidation distance, Liquidation price;
   - **Edge**: P&L (net of fees), Break-even win rate, Expectancy, Recommended risk (1/8 Kelly).
   - Use `Stat` with `wrap` for the combined distance values; render each cell only when its value is non-null.
5. If no results exist, show the existing empty state instead of the hero/groups.

**Data**

- No new math; all twelve result fields already exist.
- Hero shows `requiredMargin` and `rr`; the groups show the remaining ten. P&L moves to Edge.
- Direction chip uses `direction.long` / `direction.short`; no new copy.
- `hasResults` remains the gate for the hero/groups.

**Tests**

- Keep the supported-results and missing-inputs tests; confirm R/R is absent when target is null, and Required margin is absent when leverage is null.
- Add: direction chip; group headings; P&L in Edge; only one live region; Enter focus order still risk → entry → … → win rate; distance values can wrap.
- Confirm Clear still empties the module store and the empty state returns.

### 5.7 Settings → Preferences (Option 1)

**Files**

- `src/features/settings/pages/PreferencesPage.tsx`

**Layout**

- Center the 896 px column with `mx-auto`.
- Move `preferences.footerNote` to the top, before the first card; keep the version/platform line at the bottom.
- Four cards in order:
  1. **Trading defaults**: default market, account size, risk per trade, leverage, fee per side, maintenance margin, fees in risk, **auto-close new trades** (moved here from Market data).
  2. **Display**: currency, default stats range.
  3. **Market data**: price provider, notification status, CoinGecko key. Remove auto-close; do not duplicate it.
  4. **Interface**: language, and the Windows-only close behavior.
- Mobile: pair account/risk, leverage/fee, maintenance/fees in two columns; selects, hinted fields, the API key and auto-close stay full width. Desktop: 3 columns for Trading defaults, 2 for Display/Interface, and a full-width key.
- Keep every field, hint, clamp, save-on-change and the notification status behavior.

**Copy**

- Add `preferences.tradingDefaults` and `preferences.display`.
- Leave `preferences.defaults` unused for compatibility; do not remove existing keys.

**Tests**

- Update the `Defaults` text assertions to `Trading defaults` (tests at the current page-title/first-card checks).
- Add: auto-close is inside Trading defaults, not Market data; footer note precedes the first card; Display contains currency and stats range.
- Keep provider/auto-close/key persistence and Windows-only close tests.

### 5.8 Settings → Themes (Option 1)

**Files**

- `src/features/settings/pages/ThemesPage.tsx`

**Layout**

- Center with `mx-auto`.
- Add a small **Themes** section label above the gallery (reuse `nav.themes`; no new copy).
- Theme cards:
  - larger preview (~128 px) with a top bar, a surface card, a small bar chart using primary/secondary/tertiary and a primary button;
  - keep `data-theme={themeId}` and `data-accent={accent}` on the preview so it renders in the selected accent;
  - active border plus a check; keep `aria-pressed`;
  - label and description below.
- Accent card:
  - six 40 px triad swatches (primary/secondary/tertiary) using a conic gradient of semantic tokens, wrapped in `data-theme={theme}` / `data-accent={accentId}`;
  - active border, check and `aria-pressed`; keep the accessible label/title;
  - description unchanged.
- Move `themes.footer` above the gallery; no new copy. Keep the Accent heading so the a11y script's `Accent` ready check still works.

**Tests**

- Add `ThemesPage.test.tsx`: three theme buttons, six accent buttons, active `aria-pressed`, checks, previews carrying the right `data-theme`, and clicking updates the provider.
- No dictionary changes.

### 5.9 Settings → Data Controls (Option 4)

**Files**

- `src/features/settings/pages/DataControlsPage.tsx`
- New `src/features/settings/components/ImportModeCards.tsx`

**Layout**

- Center with `mx-auto`.
- New page note at the top: **All data is stored on this device. Export a backup before resetting.** with an info icon.
- **Restore** card first, with two numbered steps:
  1. **Choose how to restore** — `ImportModeCards` (Merge / Replace) with short descriptions.
  2. **Choose a backup file** — the existing hidden file input and **Choose file** button.
- Keep the conditional Install card immediately above Export; it is unchanged.
- Export card unchanged; Sample data card unchanged.
- **Danger zone** card last: error-tinted border/background, existing reset description and danger button. The reset confirmation sheet title stays **Reset** and its behavior is unchanged.
- Keep the existing success/error message; it is a status, not a card. Do not move the confirmation sheets.

**Behavior**

- `mode` remains `'merge' | 'replace'`; import, theme restore, error mapping and message interpolation are unchanged.
- `ImportModeCards` owns only presentation and keyboard selection; the file input and `handleFile` stay in the page.
- No schema, repository or backup-format changes.

**Copy**

- `data.pageNote`, `data.restore.title` (Restore), `data.restore.stepMode`, `data.restore.stepFile`, `data.restore.mergeDescription`, `data.restore.replaceDescription`, `data.dangerZone`.
- Keep `data.import.chooseFile` (**Choose file**), `data.import.modeAria`, Merge/Replace labels and all existing messages. Leave the old `data.import.description`/`title` unused if that avoids breaking anything.

**Tests**

- The existing `radiogroup` name **Import mode** must still pass.
- Add: Merge/Replace radio cards; Arrow keys/Home/End change the mode; `aria-checked`/roving tabindex; import still sends the selected mode; page note; Danger zone contains the reset button.
- Keep file upload, invalid backup, reset/cancel and sample-data tests.

### 5.10 Settings → Documentation (Option 4)

**Files**

- `src/features/settings/pages/DocumentationPage.tsx`
- New `DocumentationPage.test.tsx`

**Layout**

- Center with `mx-auto`.
- Find the `getting-started` doc from the existing groups. Render a featured card above the index:
  - label **Start here**;
  - title **Getting Started** (existing doc title);
  - promo **New to ClyTrade? Begin with what the app is, how a typical session flows, and how to move around.**;
  - button **Open guide** opening the existing reader sheet.
- Filter `getting-started` out of the Basics group **in the page only**. Basics then shows Design Philosophy, AI Usage and Platforms & Releases (three docs); Features and Calculators keep their counts. Do not change `src/docs/registry.ts`, `DOCS` or the total 13.
- Desktop: featured card full width, group cards in two columns (`lg:grid-cols-2`). Mobile: one column.
- The reader sheet, Markdown body, duplicate sheet title and doc bodies stay unchanged.

**Copy**

- `docs.featured.title`, `docs.featured.promo`, `docs.featured.open`; both dictionaries.
- No registry title/summary changes.

**Tests**

- Add: featured card and Open guide opens the Getting Started sheet; Basics has exactly three rows; the filtered doc is absent from Basics; all 13 docs are still reachable through the page/registry.
- `src/docs/registry.test.ts` must stay green.

## 6. New and changed copy

English copy below is the proposed text; Persian mirrors each key with the same placeholders and meaning. Add both dictionaries in the same phase.

### Journal

| Key                                      | English                                          | Used by                    |
| ---------------------------------------- | ------------------------------------------------ | -------------------------- |
| `journal.snapshot.allTrades`             | All trades                                       | Snapshot header            |
| `journal.snapshot.total`                 | {{count}} total                                  | Snapshot actions           |
| `journal.snapshot.closedCount`           | {{count}} closed                                 | Net PnL hint               |
| `journal.snapshot.openRisk`              | Open risk                                        | Snapshot KPI               |
| `journal.snapshot.positions` (one/other) | {{count}} position / {{count}} positions         | Open-risk hint             |
| `journal.snapshot.withoutStop`           | {{count}} without stop                           | Open-risk hint when needed |
| `journal.snapshot.perClosedTrade`        | Per closed trade                                 | Average R hint             |
| `journal.snapshot.recentTrades`          | Recent trades                                    | List card title            |
| `journal.snapshot.newestFirst`           | Newest first                                     | List card action           |
| `journal.statusFilter`                   | Trade status                                     | Status control aria-label  |
| `journal.targetStop`                     | Target {{target}} · Stop {{stop}}                | Open row levels            |
| `journal.stats.period.7d`                | Last 7 days                                      | Curve header               |
| `journal.stats.period.30d`               | Last 30 days                                     | Curve header               |
| `journal.stats.period.90d`               | Last 90 days                                     | Curve header               |
| `journal.stats.period.ytd`               | Year to date                                     | Curve header               |
| `journal.stats.period.all`               | All time                                         | Curve header               |
| `journal.stats.perClosedTrade`           | Per closed trade                                 | Average R hint             |
| `journal.stats.closedTrades` (one/other) | {{count}} closed trade / {{count}} closed trades | Average win/loss hint      |
| `journal.stats.closedTradesLabel`        | Closed trades                                    | Best/worst hint            |
| `journal.stats.tradeRange`               | Trade {{start}}–{{end}}                          | PnL card action            |

Existing `journal.stats.closedOpen`, `winRateHint`, `tradeNumber` and all column labels are reused. The footer count intentionally repeats the toolbar count.

### Portfolio

| Key                            | English                               | Used by                     |
| ------------------------------ | ------------------------------------- | --------------------------- |
| `portfolio.holdings`           | Holdings                              | Overview list title         |
| `portfolio.largestFirst`       | Largest first                         | Allocation header           |
| `portfolio.stats.portfolioMap` | Portfolio map                         | Stats map title             |
| `portfolio.stats.mapHint`      | Size = value · Color = unrealized PnL | Stats map hint              |
| `portfolio.stats.total`        | Total                                 | Stats total row             |
| `portfolio.stats.share`        | Share                                 | Accessible allocation table |

Existing `portfolio.autoPriceOff` (**Manual**), `portfolio.atCost`, `portfolio.priceMissing`, `portfolio.stats.allocation`, `portfolio.stats.pnlByAsset`, `portfolio.stats.assetCount`, `portfolio.stats.valuationNote` and all column labels are reused.

### Calculations

| Key                    | English  | Used by    |
| ---------------------- | -------- | ---------- |
| `calc.groups.position` | Position | Group card |
| `calc.groups.levels`   | Levels   | Group card |
| `calc.groups.edge`     | Edge     | Group card |

Existing `calc.results`, `calc.rr`, `calc.requiredMargin`, `calc.netOfFees`, `calc.recommendedRiskHint` and all result labels are reused.

### Preferences

| Key                           | English          | Used by     |
| ----------------------------- | ---------------- | ----------- |
| `preferences.tradingDefaults` | Trading defaults | First card  |
| `preferences.display`         | Display          | Second card |

### Data Controls

| Key                               | English                                                              | Used by          |
| --------------------------------- | -------------------------------------------------------------------- | ---------------- |
| `data.pageNote`                   | All data is stored on this device. Export a backup before resetting. | Page note        |
| `data.restore.title`              | Restore                                                              | Restore card     |
| `data.restore.stepMode`           | Choose how to restore                                                | Step 1 heading   |
| `data.restore.stepFile`           | Choose a backup file                                                 | Step 2 heading   |
| `data.restore.mergeDescription`   | Keep existing records and overwrite matching ids.                    | Merge card       |
| `data.restore.replaceDescription` | Clear the database first, then import.                               | Replace card     |
| `data.dangerZone`                 | Danger zone                                                          | Destructive card |

### Documentation

| Key                   | English                                                                                           | Used by          |
| --------------------- | ------------------------------------------------------------------------------------------------- | ---------------- |
| `docs.featured.title` | Start here                                                                                        | Featured eyebrow |
| `docs.featured.promo` | New to ClyTrade? Begin with what the app is, how a typical session flows, and how to move around. | Featured promo   |
| `docs.featured.open`  | Open guide                                                                                        | Featured button  |

No new copy for Alerts or Themes.

## 7. Tests and verification

### Test files to update or add

| File                                                          | Work                                                                                                          |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/features/journal/pages/JournalOverviewPage.test.tsx`     | Replace `tr` row queries; add snapshot, open-risk, status-control and sync tests                              |
| `src/features/journal/pages/JournalStatsPage.test.tsx`        | Scope repeated counts; add curve header/footer, five-cell strip, single range control; split value assertions |
| `src/features/journal/logic/journalSnapshot.test.ts`          | New: fees, stopless, empty, mixed rows                                                                        |
| `src/features/portfolio/pages/PortfolioOverviewPage.test.tsx` | Scope duplicate totals; add value order, manual label, flat tone, invalid row                                 |
| `src/features/portfolio/pages/PortfolioStatsPage.test.tsx`    | Scope duplicate totals; add map, total row, legend, duplicate-symbol keys, invalid rows                       |
| `src/features/alerts/pages/AlertsPage.test.tsx`               | Add Activity-before-rules and review-default tests; fix clear-history default                                 |
| `src/features/calculations/pages/CalculatorPage.test.tsx`     | Add hero, chip, groups, single live region; keep null and focus-order tests                                   |
| `src/features/settings/pages/PreferencesPage.test.tsx`        | Update `Defaults` to `Trading defaults`; add auto-close placement and note order                              |
| `src/features/settings/pages/ThemesPage.test.tsx`             | New: gallery, previews, accent triads, checks                                                                 |
| `src/features/settings/pages/DataControlsPage.test.tsx`       | Add mode cards, keyboard, page note and Danger zone                                                           |
| `src/features/settings/pages/DocumentationPage.test.tsx`      | New: featured card, Open guide, Basics count, no registry change                                              |
| `src/i18n/dictionaries.test.ts`                               | Must stay green; no weakening                                                                                 |
| `src/docs/registry.test.ts`                                   | Must stay green; no registry change                                                                           |

### Commands after each phase

```bash
npm run typecheck
npm run lint
npm test
```

### Final verification

```bash
npm run build
npm run a11y
npm run screenshots
```

- `npm run a11y`: key pages × Light/Dark/OLED × desktop/mobile; fix serious/critical.
- `npm run screenshots`: regenerate committed desktop PNGs after the UI is final.
- Manually inspect all ten pages at 390 × 844 and 1440 × 900 in Dark + Blue; spot-check Light/OLED and all six accents, plus Persian RTL for the changed pages.
- Confirm no diff in `src/calculations/**`, `src/data/models/**` (schema), `src/data/repositories/**` or `src/data/sampleData.ts`.

## 8. Implementation order (commit-sized phases)

Each phase includes its own i18n keys, docs updates and tests; run typecheck, lint and tests before moving on. No commit is made unless requested.

| Phase | Scope                  | Key files                                                                            | Extra verification                             |
| ----- | ---------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------- |
| 1     | Journal Overview       | Overview page, `JournalTradeList`, `journalSnapshot` + test, docs/AGENTS filter rule | Row keyboard; snapshot scope; 390/1440         |
| 2     | Journal Stats          | Stats page, `Stat.wrap`, copy                                                        | Single range control; count scoping; 390/1440  |
| 3     | Portfolio Overview     | Overview page, `PortfolioHoldings`, `PortfolioAllocationBar`, `portfolioColors`      | Manual/flat/order; 390/1440                    |
| 4     | Portfolio Stats        | Stats page, `PortfolioTreemap`; reuse bar/colors                                     | Map contrast; duplicate symbols; 390/1440      |
| 5     | Alerts                 | `AlertsPage`, `AlertActivity`, `AlertRuleList`, alerts docs                          | Review default; DOM order; compact rules       |
| 6     | Calculations           | `CalculatorPage`, `Stat.wrap` usage                                                  | Null cases; live region; Enter order           |
| 7     | Settings Preferences   | `PreferencesPage`                                                                    | Auto-close move; centered; note order          |
| 8     | Settings Themes        | `ThemesPage` + test                                                                  | Previews; triads; checks; all themes           |
| 9     | Settings Data Controls | `DataControlsPage`, `ImportModeCards`                                                | Keyboard radiogroup; import modes; Danger zone |
| 10    | Settings Documentation | `DocumentationPage` + test                                                           | Featured card; Basics three; reader sheet      |
| 11    | Cross-page finish      | scripts, screenshots, README captions, final docs, full verification                 | a11y, screenshots, build, all themes/RTL       |

Suggested commit subjects if you later ask for commits:

```
feat(journal): snapshot header and status filter
feat(journal): curve-first stats
feat(portfolio): allocation-first overview
feat(portfolio): portfolio map stats
feat(alerts): triage inbox
feat(calculations): answer-first layout
feat(settings): grouped preferences
feat(settings): theme gallery
feat(settings): restore flow
feat(settings): start-here documentation
chore: refresh screenshots and a11y selectors
```

## 9. Risks and mitigations

- **Snapshot vs filters.** The all-time snapshot intentionally contradicts the old "totals follow filters" rule. The label, the status control and both docs must make the scope explicit. If the user prefers filtered, change this before implementation.
- **Open risk differs from the mockup.** Fees-in-risk defaults to Included, so the real value is $246.35. Do not hard-code $240.00; the test should assert the preference-driven value.
- **Duplicate text and fragile tests.** Counts, totals and values intentionally appear in multiple places. Use `within` and `getAllByText`, not global `findByText`.
- **Custom rows and nested controls.** Never put Edit/Delete inside the row button. Use a primary button plus sibling action buttons, and verify Tab/Enter.
- **Treemap contrast and labels.** Small cells must not carry unreadable text; the legend and sr-only table carry the data. Check every accent in light theme; add a ring/outline where needed.
- **Allocation color semantics.** Position colors are for allocation only; the map uses profit/loss colors. Do not mix the two palettes.
- **Alerts behavior change.** The review default hides All content until the user switches. Update the test and both docs; keep the user's scope choice local.
- **Data Controls radio semantics.** The mode cards need a real radiogroup, roving tabindex and RTL-aware arrows; a pair of styled buttons is not enough.
- **Documentation registry.** Filter Getting Started in the page; do not remove it from the registry or change the 13-doc count.
- **Settings heights.** Centering and grouped cards must fit 1440 × 900 without clipping; mobile scrolls. Do not widen the 896 px column.
- **Generated assets.** Regenerate screenshots and never hand-edit them; review README captions after the final capture.
- **Protected files.** No calculations, schema, repository or sample-data changes. If a proposed change seems to need one, stop and ask.

## 10. Definition of done

- [ ] All ten chosen directions implemented at 390 × 844 and 1440 × 900.
- [ ] Existing functionality preserved; only the flagged behavior changes (snapshot scope/status control, Alerts review default, mobile pencil removal) are visible.
- [ ] All new copy exists in both dictionaries with identical keys/placeholders; Persian is translated.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run a11y` pass.
- [ ] Screenshots regenerated; README captions checked.
- [ ] AGENTS and both locale docs updated for filtering, journal, alerts, portfolio and calculator behavior.
- [ ] No changes under `src/calculations/**`, the Dexie schema, repositories or `sampleData.ts`.
- [ ] Nothing committed unless requested.

## 11. Approval

If this plan matches the approved directions, reply **approved**. If any of the five confirmation items or the copy should change, list the change and I will revise the plan before touching application code.
