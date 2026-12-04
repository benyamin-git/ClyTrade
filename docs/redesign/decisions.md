# UI redesign — decisions

Working record for the page-by-page redesign. One direction is chosen per page,
then the implementation plan is written after all pages are decided.
Implementation plan: [implementation-plan.md](implementation-plan.md).

## Working rules

- **Mobile viewport** images are 390 × 844 (responsive PWA, no browser chrome).
- **Windows** images are 1440 × 900 app windows, with the native title bar drawn
  so the desktop composition is reviewed at a realistic size.
- Mockups use **Dark + Blue**; every direction is built from the existing
  semantic tokens and works in Light / Dark / OLED and all six accents.
- Mockups use the app's built-in sample data only. Exception: Alerts has no
  built-in alert rules or events, so its mockups seed representative
  rules/events and label them as design data.
- Existing functionality is kept. Any interaction change or new control is
  called out under the option and needs approval before implementation.
- Sheets (filters, trade form, delete) move with their parent page.

## Page order

1. Journal → Overview
2. Journal → Stats
3. Portfolio → Overview
4. Portfolio → Stats
5. Alerts → Overview
6. Calculations → Overview
7. Settings → Preferences
8. Settings → Themes
9. Settings → Data Controls
10. Settings → Documentation

## Journal Overview

### Option 1 — Open-first cards

Open positions become full cards with entry, stop, target and distances; closed
trades stay as compact two-line rows with PnL and R. Focus: see what is at risk
first. Trade-off: fewer closed trades per screen.

- Windows: open cards sit two-up and the closed list spans the content column,
  with entry → exit and size shown between the symbol and the PnL.
- Mobile: `docs/redesign/mockups/journal-overview/journal-overview-opt1-mobile.png`
- Windows: `docs/redesign/mockups/journal-overview/journal-overview-opt1-windows.png`

### Option 2 — Dense ledger

One list grouped as Open / November / October. 56 px rows; tapping a row expands
entry, exit, size, fees, strategy and tags in place, with explicit Edit and
Delete. Focus: maximum trades per screen. Trade-off: tapping no longer opens the
edit form directly (one extra tap), which must be approved.

- Windows: the ledger becomes a real column table (side, entry, exit, size,
  fees, opened, net PnL) with the strategy under each symbol; the inline detail
  panel is a mobile interaction, and desktop rows keep the kebab menu.
- Mobile: `…/journal-overview-opt2-mobile.png`
- Windows: `…/journal-overview-opt2-windows.png`

### Option 3 — Snapshot header

An all-time KPI card (net PnL, win rate, average R, open risk), a status
segmented control and uniform trade rows. Focus: decide from context, not just
from the list. Trade-off: the segmented control adds a quick status filter that
already exists inside the filter sheet.

- Windows: the four KPIs sit in one row and the trade list is carded, with
  entry → exit, size, target/stop and R visible without opening anything.
- Mobile: `…/journal-overview-opt3-mobile.png`
- Windows: `…/journal-overview-opt3-windows.png`

### Option 4 — Weekly timeline

Trades grouped by week with a weekly PnL total and a date rail. Open positions
stay pinned above the history. Focus: review rhythm and story. Trade-off: the
least dense option; a long journal needs more scrolling.

- Windows: the rail becomes a weekly review board — an open-positions panel
  above a two-column grid of week cards, newest first.
- Mobile: `…/journal-overview-opt4-mobile.png`
- Windows: `…/journal-overview-opt4-windows.png`

### Option 5 — Touch table

Keeps the table, but freezes Symbol and Net PnL, scrolls the middle columns and
shows a swipe hint with a scroll fade. Focus: smallest change, desktop-like
scanning. Trade-off: hidden columns are less discoverable, and the table is
still the weakest form factor on a phone.

- Windows: the full table fits without horizontal scroll; frozen columns, the
  fade and the swipe hint disappear, and tags sit under each symbol.
- Mobile: `…/journal-overview-opt5-mobile.png`
- Windows: `…/journal-overview-opt5-windows.png`

**Chosen:** Option 3 — Snapshot header

## Journal Stats

Images live in `docs/redesign/mockups/journal-stats/`.

Mocked on the 30D range from the sample data: net **$777.55**, 5 closed / 2 open,
80% win rate (4W / 1L), PF 3.27, avg R 1.71R, avg win $279.91, avg loss
-$342.08, best $398.37, worst -$342.08. Every direction keeps the six existing
stats, both charts, the range control and the filter sheet. No new calculations.

Shared mobile change: the time range gets its own 48 px row, with Filters and the
closed/open count below it. The six stats no longer truncate on a phone.

### Option 1 — Command deck

A hero answers the question first — net PnL, win rate, profit factor and average
R — then the equity curve and PnL bars sit side by side, with average win/loss
and best/worst as a final row. Focus: answer first, evidence next. Trade-off:
the secondary stats sit below the charts on mobile.

- Windows: net PnL block on the left, three key stats on the right; charts split
  7/5; two context cards below.
- Mobile: `…/journal-stats-opt1-mobile.png`
- Windows: `…/journal-stats-opt1-windows.png`

### Option 2 — Curve first

The equity curve owns the screen — full width, taller, with net PnL in its
header and the period in its footer. A five-cell performance strip follows, then
PnL per trade. Focus: trajectory. Trade-off: on a phone the trade bars come
after the strip, and the KPI hierarchy is deliberately secondary.

- Windows: full-width curve; five-cell strip; full-width PnL panel.
- Mobile: `…/journal-stats-opt2-mobile.png`
- Windows: `…/journal-stats-opt2-windows.png`

### Option 3 — Performance grid

Six metric tiles, each with a small data visual: equity sparkline, win-rate
progress, gross profit/loss split, R distribution, average win/loss bars and
best/worst range. The two charts follow side by side. Focus: all six stats
comparable at a glance. Trade-off: the charts start below the fold on mobile.
The visuals use existing stats and per-trade R values; no new calculations.

- Windows: 3 × 2 tile grid; equity and PnL charts two-up below.
- Mobile: `…/journal-stats-opt3-mobile.png`
- Windows: `…/journal-stats-opt3-windows.png`

### Option 4 — Win/loss anatomy

A performance panel leads with the 80% win rate, net PnL, a gross-profit vs
gross-loss split with counts, average win/loss, PF, average R and best/worst.
The equity curve sits beside it, and PnL per trade runs full width below. Focus:
understand how the result was made. Trade-off: less emphasis on the curve than
options 1–2.

- Windows: anatomy panel (5) beside the equity curve (7); PnL full width below.
- Mobile: `…/journal-stats-opt4-mobile.png`
- Windows: `…/journal-stats-opt4-windows.png`

### Option 5 — One-page report

A single report: period and net PnL header, equity curve, PnL bars, a
performance table, wins-vs-losses split and a compact list of the period's five
closed trades. Focus: one page of evidence, maximum information per screen.
Trade-off: the least visual punch. **Flagged addition:** the closed-trades list
is new content; it reuses the filtered rows and adds no calculations.

- Windows: 7/5 report body — charts left, table + split + trade list right.
- Mobile: `…/journal-stats-opt5-mobile.png`
- Windows: `…/journal-stats-opt5-windows.png`

Cross-option notes: new copy is needed in both dictionaries — "Last 30 days",
"Gross profit vs loss", "Wins / Losses", "Closed trades", "Per closed trade",
"avg win / avg loss" — along with the existing stats labels. No math changes.

**Chosen:** Option 2 — Curve first

## Portfolio Overview

Images live in `docs/redesign/mockups/portfolio-overview/`.

Mocked on the liveserver's current sample data with live prices captured at
7:12 PM: total **$18,649.05**, cost **$23,235.00**, unrealized PnL
**-$4,585.95 (-19.74%)**, six holdings (BTC, ETH, SOL, LINK, ARB, USDT). Four
prices are automatic, one is manual (USDT) and one is at cost (ARB). The mixed
gain/loss state is deliberate: only BTC is up, three crypto positions are down,
and the two flat positions show neutral rather than green.

All directions keep the Filters button, Add asset, row/card-tap edit, explicit
delete, the filter sheet, empty states and totals that follow the filtered rows.
No new controls and no calculation changes. Shared display changes, all from
existing calculations and data:

- Holdings are ordered by value, largest first. The current table is in symbol
  order; there is no new sort control.
- Total cost, total return, asset count and per-holding allocation shares are
  surfaced on the overview. These already exist in `calculatePortfolioTotals`
  and `buildAllocation`; the Portfolio Stats page shows the same figures.
- Mobile holdings rows drop the redundant pencil and keep row-tap edit plus the
  delete button; desktop keeps both icons.
- Flat positions render neutral, not profit-colored.
- Manual prices show "Manual" instead of a fetch time, so the missing timestamp
  has a reason. ARB keeps the existing "at cost" treatment.

### Option 1 — Net worth snapshot

A large total-value hero with unrealized PnL/return and total cost, followed by
one holdings list. Every row shows price + freshness, quantity @ average cost,
market, value, PnL/%, an allocation bar and the actions. Focus: answer "what am
I worth" first, then make every holding readable. Trade-off: adds total cost and
per-holding allocation, and the rows are taller than the current table.

- Windows: six-column rows (asset with quantity/avg/market underneath, price,
  value, PnL, allocation, actions); all six holdings fit.
- Mobile: three-line rows; price and allocation percentage share the last
  line; all content fits with one short scroll.
- Mobile: `…/portfolio-overview-opt1-mobile.png`
- Windows: `…/portfolio-overview-opt1-windows.png`

### Option 2 — Allocation first

A 100% stacked allocation bar sits under the value/PnL/cost hero, and the
holdings list doubles as its legend with a matching dot and allocation share on
each row. Focus: composition and concentration. Trade-off: repeats the
Portfolio Stats allocation, makes PnL less dominant, and the darker theme-role
colors are subtle for the two smallest positions.

- Windows: the bar spans the full hero width; holdings use six columns with the
  color dot and allocation text instead of a per-row bar.
- Mobile: bar below the hero; three-line rows with the dot and allocation share.
- Mobile: `…/portfolio-overview-opt2-mobile.png`
- Windows: `…/portfolio-overview-opt2-windows.png`

### Option 3 — Holding cards

A four-cell summary strip (total value, unrealized PnL, return, total cost) then
one card per asset: value, PnL/%, quantity, average cost, price/status,
allocation bar, market and both actions. Focus: each holding is a first-class
object with generous touch targets. Trade-off: only two cards fit a 390 × 844
screen, so six holdings need a long scroll and comparing assets is harder.

- Windows: 3 × 2 card grid; all six cards visible.
- Mobile: one card per row; summary becomes 2 × 2.
- Mobile: `…/portfolio-overview-opt3-mobile.png`
- Windows: `…/portfolio-overview-opt3-windows.png`

### Option 4 — Dense ledger

A compact totals strip (total value, unrealized PnL, total cost, return) and a
ledger-first page. Desktop keeps the current eight data columns with a cleaner
hierarchy; mobile becomes two-line rows — asset/value, then price/PnL — with
row-tap edit and delete. Focus: maximum holdings per screen and desktop
precision. Trade-off: mobile hides quantity, average cost and allocation (they
remain in the edit sheet), and there is no allocation visual. This is the only
direction where all six holdings fit one mobile screen.

- Windows: full table with quantity, average cost and PnL % visible.
- Mobile: all six holdings visible without scrolling; no horizontal table.
- Mobile: `…/portfolio-overview-opt4-mobile.png`
- Windows: `…/portfolio-overview-opt4-windows.png`

### Option 5 — Portfolio pulse

A compact value hero, a Movers card (top gain / top loss by unrealized PnL), a
Prices card (4 automatic · 1 manual · 1 at cost, last update 7:12 PM), then
compact holdings. Focus: what needs attention today and whether the prices can
be trusted. Trade-off: the most new content, some overlap with Portfolio Stats,
and the movers/status summaries are derived from existing rows and price modes
rather than new math. **Flagged addition:** the insight cards are new content
and need explicit approval. On mobile the insights push holdings below the fold.

- Windows: hero; Movers and Prices side by side; all six holdings fit.
- Mobile: insight cards stack; holdings scroll.
- Mobile: `…/portfolio-overview-opt5-mobile.png`
- Windows: `…/portfolio-overview-opt5-windows.png`

Cross-option notes: new copy is needed in both dictionaries — "Largest first",
"Holdings" (the chosen Option 2 section heading), "Movers", "By unrealized
PnL", "Top gain", "Top loss", "Prices". Reused labels:
Total value, Unrealized PnL, Total cost, Return, Allocation, Quantity, Price,
Automatic, Manual, at cost (shown sentence-case where it starts a label), and
Price updated. No calculation, schema or repository changes. No new controls;
the allocation bar and insight cards are read-only.

**Chosen:** Option 2 — Allocation first

## Portfolio Stats

Images live in `docs/redesign/mockups/portfolio-stats/`.

Mocked on the same sample snapshot as Portfolio Overview: total **$18,649.05**,
cost **$23,235.00**, unrealized PnL **-$4,585.95**, return **-19.7%**. (The Stats
summary formats the return to one decimal today; the Overview table formats PnL %
to two, so the Overview mockups show -19.74%. The live page was a few dollars
newer at capture; the Overview snapshot is kept for continuity.) Six assets:
BTC **$8,896.80 / 47.7% / +$1,096.80**, ETH **$4,115.05 / 22.1% / -$2,884.95**,
SOL **$2,818.80 / 15.1% / -$1,981.20**, LINK **$1,358.40 / 7.3% / -$816.60**,
ARB **$960.00 / 5.1% / $0** (at cost) and USDT **$500.00 / 2.7% / $0** (manual,
flat).

Every direction keeps the Filters button, filter sheet, four summary stats,
allocation and PnL-by-asset data, the valuation note, empty states and totals
that follow the filtered rows. No new controls, calculations, schema or
repository changes. Shared display changes:

- Allocation is ordered by value, largest first; the color order now matches the
  chosen Portfolio Overview (BTC primary, ETH tertiary, SOL secondary, LINK
  primary-container, ARB tertiary-container, USDT secondary-container). The
  current page uses symbol order. There is no new sort control.
- PnL is ranked by impact instead of ticker order, and values are shown on the
  chart/list rather than hover-only. The existing accessible data tables stay.
- The summary is a labelled four-cell strip; the redundant "Portfolio" card
  title is removed because the top bar already says Portfolio.
- Flat positions render neutral, not profit-colored.
- All Windows pages fit the 900 px window (756 px content). Mobile content
  heights: Option 1 1080 px, Option 2 910 px, Option 3 914 px, Option 4 1094 px,
  Option 5 800 px.

### Option 1 — Balanced split

The familiar pair, refined: summary strip, allocation donut + legend, then
ranked horizontal PnL bars with exact values. Focus: keep both lenses, make the
PnL readable on a phone. Trade-off: still two separate panels; on mobile the
allocation card fills most of the first screen and the PnL bars start below the
fold. No new content; the horizontal bars and value labels are display changes.

- Windows: allocation and PnL cards two-up; all six PnL rows fit.
- Mobile: summary 2 x 2, allocation card, then PnL card; short scroll.
- Mobile: `…/portfolio-stats-opt1-mobile.png`
- Windows: `…/portfolio-stats-opt1-windows.png`

### Option 2 — Result first

The loss leads: a hero with unrealized PnL and return, plus total value and cost;
a stacked allocation bar with legend; a ranked vertical PnL chart with value
labels. Focus: the result and its composition. Trade-off: total value is no
longer the hero, the loss is deliberately prominent, and the donut is replaced
by a bar. No new content; the hero order and chart labels are display changes.

- Windows: result hero; allocation bar and PnL chart two-up.
- Mobile: hero, allocation card, PnL chart; scroll.
- Mobile: `…/portfolio-stats-opt2-mobile.png`
- Windows: `…/portfolio-stats-opt2-windows.png`

### Option 3 — Contribution waterfall

A cumulative waterfall shows how each asset built the -$4,585.95 total: BTC's
gain first, then ETH, SOL and LINK pulling it down, then the two flat positions.
Allocation sits beside it as a stacked bar and legend. Focus: understand what
caused the result. Trade-off: a new chart form, allocation is demoted, and the
labels are compact on a phone. **Flagged addition:** the waterfall is a new
visual; the cumulative offsets are display-only and the total is the existing
PnL. New copy: "PnL contribution", "Total".

- Windows: waterfall 7, allocation 5; both fit.
- Mobile: waterfall first, allocation below; scroll.
- Mobile: `…/portfolio-stats-opt3-mobile.png`
- Windows: `…/portfolio-stats-opt3-windows.png`

### Option 4 — Portfolio map

A treemap sized by value and tinted by unrealized PnL, with the Option 2
allocation card beside it. The card's list doubles as the bar's legend: color
dot, share, value, PnL and a total row. Focus: concentration and performance in
one view, with exact allocation always visible. Trade-off: small holdings (ARB,
USDT) cannot carry map labels, so the list is required; the treemap is less
precise than the bar. The treemap uses PnL tint; the allocation bar and dots use
the six position colors, so the two color systems have different jobs.
**Flagged addition:** the treemap is a new visual; the allocation bar is the
Option 2 pattern, merged into the same card to avoid duplicating the list. Area
and color come from existing allocation shares and PnL; no new metric. New copy:
"Portfolio map", "Size = value · Color = unrealized PnL", "Total"; "Allocation"
is an existing label and "Largest first" is already required by the chosen
Portfolio Overview.

- Windows: map 7; Allocation 5 (stacked bar + dotted list + total); both fit.
- Mobile: map, then Allocation card; content height 1094 px. The second mobile
  image is scrolled to the full Allocation card.
- Mobile: `…/portfolio-stats-opt4-mobile.png`
- Mobile, scrolled: `…/portfolio-stats-opt4-allocation-mobile.png`
- Windows: `…/portfolio-stats-opt4-windows.png`

### Option 5 — Asset breakdown

One table replaces both charts: asset, allocation bar + share, value, PnL and
return, with a total row. On mobile each holding is two lines, so all six fit
with a very short scroll. Focus: precise comparison and mobile density.
Trade-off: no composition visual at a glance; the page reads as a ledger.
**Flagged addition:** per-asset return is new to the Stats page (it already exists
in the metrics and on Portfolio Overview), and the table replaces the charts.
New copy: "Asset breakdown", "Total".

- Windows: full five-column table with total row.
- Mobile: summary and two-line rows; 800 px content height.
- Mobile: `…/portfolio-stats-opt5-mobile.png`
- Windows: `…/portfolio-stats-opt5-windows.png`

Cross-option notes: new copy in both dictionaries — "Largest first" (already
needed for the chosen Portfolio Overview), "PnL contribution", "Portfolio map",
"Size = value · Color = unrealized PnL", "Asset breakdown", "Total".
Reused labels: Total value, Total cost, Unrealized PnL, Return, Allocation,
Unrealized PnL by asset, assets and Filters. The mockups show values instead of
relying on hover, but keep the existing screen-reader data tables; the treemap,
waterfall and table need visible data equivalents, which Options 3–5 already
have (allocation legend/list, table). No math changes.

**Chosen:** Option 4 — Portfolio map, plus the Option 2 allocation bar, merged
into the Allocation card

## Alerts

Images live in `docs/redesign/mockups/alerts/`.

**Current-page diagnosis.** The current order is compact status line → Active
rules → Activity. With six rule rows (four custom rules plus two journal-trade
rows), the first mobile screen is entirely rules; Activity starts below the fold.
Activity's default scope is **All**, so the time-sensitive review card can sit
below newer unread stop events, and the review count is only a small badge in
the Activity header. The compact status line opens the existing status/details
sheet (`AlertStatusStrip` + `BackgroundMonitoringCard`); every direction keeps
that sheet, the refresh cooldown and the background controls.

**Data note.** The built-in sample data has no alert rules or events. These
mockups seed four representative alert rules, a representative price snapshot
and a small event set — a BTCUSDT gap review, a BTC stale-price review, two
unread stop hits, a read target hit and a read price-level event — so the
populated page can be judged. The two `BTCUSDT` / `SOLUSDT` journal-trade rows
come from the built-in sample open trades. The custom rules and events are
design data only and must not be added to `sampleData.ts`; the built-in alert
empty state remains. The current-page capture also produced stop-hit events from
live prices; those are not built-in sample rows either.

All directions keep the status line and its details sheet, refresh cooldown,
New alert, rule pause/resume/edit/delete, journal-trade edit, review actions
(close at target, close at stop, edit trade/alert, dismiss, refresh, delete),
scope and event-kind filters, Mark all read, Clear history, empty states and all
existing formatting. No new controls, calculations, schema or repository
changes.

Shared display changes:

- Rules become compact rows rather than large cards: mode/repeat, level, range
  or change, current price, distance, last-fired/reference and the same actions.
  The trade rows show the existing `Target … · Stop …` summary.
- Review cards keep the warning treatment, price/levels, every action and the
  delete control; the Activity header keeps Mark all read and Clear history.
- The selected scope in each mockup is a scenario, not a new default. The
  current Activity default is **All**. Opening on **Needs review** when reviews
  exist is a behavior change that needs approval if chosen.
- No new copy is introduced. The status counts reuse "Needs review", "Unread"
  and "Active rules"; the timeline groups use `formatDate`; the trade summary
  reuses `alerts.rules.tradeLevels`; the proximity bars carry no label.
- New read-only surfaces are called out per option; none adds a control.

### Option 1 — Triage inbox

Activity moves directly under the status line and the mockup opens on Needs
review, so both review cards are the first actionable content. Active rules
follow as compact rows. Focus: act on what needs attention first. Trade-off:
rules need a short scroll, and opening on Needs review is the default-scope
change noted above.

- Windows: both reviews two-up, all rules in two columns below; content height
  840 px, so the last rule row is partly below the fold (36 px of scroll).
- Mobile: both review cards and the Active rules header fit the first screen;
  the rules list follows. Content height 1556 px.
- Mobile: `…/alerts-opt1-mobile.png`
- Windows: `…/alerts-opt1-windows.png`

### Option 2 — Split console

The compact status line is followed by a 1.4fr / 1fr split: Activity on the left
and the Active rules rail on the right. The Activity side is on Needs review and
both reviews are stacked at full width; the rail holds all six rules in a single
column. Focus: triage and rule monitoring in one view. Trade-off: the rail is
tall, so the Windows page scrolls about 80 px; on mobile the split becomes the
same activity-then-rules stack as Option 1, with no side-by-side benefit.

- Windows: both reviews stacked left; rules rail right; content height 884 px.
- Mobile: reviews then rules; content height 1556 px.
- Mobile: `…/alerts-opt2-mobile.png`
- Windows: `…/alerts-opt2-windows.png`

### Option 3 — Watch board

Rules stay first, but become compact rows with a proximity bar under each
current price: the fill reflects how close the existing distance is to the
trigger, and paused rules are muted. Activity follows with both reviews. Focus:
scanning and adjusting levels; this is the most efficient way to see how close
everything is. Trade-off: it deliberately keeps the current page's rules-first
priority, so the review queue sits below the rules — especially on mobile. This
is the weakest triage option and is included as the explicit opposite of
Options 1, 2, 4 and 5. **Flagged addition:** the proximity bar is a new visual.
It maps the existing `distance` value to a display-only fill; there is no new
metric, copy or control.

- Windows: rules board two-up, Activity header and the top of the reviews
  visible; content height 864 px.
- Mobile: the first screen is rules only; Activity follows below; content height
  1604 px.
- Mobile: `…/alerts-opt3-mobile.png`
- Windows: `…/alerts-opt3-windows.png`

### Option 4 — Status console

The compact status becomes a console: health, provider, last sync and refresh
on the left, with two read-only counters — Needs review **2** and Unread **4** —
at the end. Activity follows on **All**, so the newest gap review leads, then the
two unread stop hits. Rules follow. Focus: trust the feed and see what needs
action without entering the Activity filter. Trade-off: the status gets more
weight, the counters duplicate information that otherwise lives in the Activity
header (the mockup moves the review badge into the console), and the rules drop
below the activity. **Flagged addition:** the two counters are a new summary
surface. Both are derived from existing event statuses; the details sheet is
unchanged.

- Windows: console in one row with the counts at the end; activity; the first
  rules are visible. Content height 989 px.
- Mobile: console top row plus two counters; gap review and two unread stop rows
  fit the first screen. Content height 1619 px.
- Mobile: `…/alerts-opt4-mobile.png`
- Windows: `…/alerts-opt4-windows.png`

### Option 5 — Timeline

Activity becomes a timeline. A **Needs review** band pins both review cards above
a day-grouped history — Nov 29, 2026 then Nov 26, 2026 — with unread dots and
compact times. Rules follow. Focus: review, then understand the sequence of
events. Trade-off: the longest page (1903 px mobile / 1163 px Windows), and the
review band is a display split: in All the review events live in the band while
non-review events fill the timeline. The existing scope and kind filters still
apply, but the implementation must separate review and history events without
duplicating them. **Flagged addition:** the band is a new arrangement, not new
content; no event or action is added.

- Windows: both reviews side by side in the band, timeline below, rules header
  at the fold; content height 1163 px.
- Mobile: both reviews stacked in the band; the timeline starts below; content
  height 1903 px.
- Mobile: `…/alerts-opt5-mobile.png`
- Windows: `…/alerts-opt5-windows.png`

Cross-option notes:

- New copy is not required for any direction. Reused labels include Activity,
  Active rules, New alert, Needs review, Unread, All, Event type, All types,
  Mark all read, Clear history, Current, Level, Range, Change, Repeat, Paused,
  Never fired, Last fired, Reference, Journal trade, Long, Stop hit, Target hit,
  Price level, Both levels crossed, Stale price, Unread and the review actions.
- New read-only additions: the status counters (Option 4), the proximity bars
  (Option 3) and the review band split (Option 5). None changes stored data or
  adds a control.
- The only behavior change under consideration is the Activity default scope.
  The mockups show Needs review for Options 1, 2, 3 and 5 and All for Option 4.
  Keeping the current All default and letting the user tap Needs review is the
  no-change path.
- The status/details sheet and BackgroundMonitoringCard are not shown in the
  mockups; they are preserved as-is.
- The seeded alert rules/events are not built-in sample data and should not be
  added to `sampleData.ts`. No changes to `src/calculations/**`, the data schema
  or repositories are implied.

**Chosen:** Option 1 — Triage inbox

## Calculations

Images live in `docs/redesign/mockups/calculations/`. The interactive build,
`mockups.html`, accepts `?screen=<1–5>-<mobile|windows>`.

**Current-page diagnosis.** The calculator is one live page: an **Inputs** card
holds eight fields, the **Results** card holds twelve answers, and leverage, fee
per side and maintenance margin are prefilled from Preferences until the user
touches the inputs. There is no Calculate button and no save: results update as
you type, a partial answer set is valid, and **Clear** empties the inputs. On
desktop the input card uses three columns and the whole page fits. On mobile the
fields stack one per row, so the first screen is inputs only; the twelve results
sit below the fold and every answer has equal visual weight. A live primary
result is not visible while typing on a phone.

**Data note.** The calculator has no built-in sample data: its values are
user-entered. These mockups use one representative long BTC setup — risk
`$250`, entry `68,200`, target `72,000`, stop `66,800`, fee per side `0.05%`,
leverage `10×`, maintenance margin `0.5%`, win rate `55%`. The price levels are
the same as the built-in open BTCUSDT sample trade, and the fee, leverage and
maintenance values match the Preferences defaults, but the risk and win rate are
representative. Every displayed result is the real output of the existing
calculator (`src/features/calculations/logic/positionCalculator.ts`); no new math
or stored data is introduced.

All directions keep the eight inputs, the twelve results, live updates, partial
answers, the existing empty state, the help button, the Clear action, the
Preferences-prefilled defaults and all existing formatting. No option adds an
input, calculation, control, schema change or repository change. The derived
direction is shown as a read-only **Long** chip in Options 1–4; the calculator
already infers direction from the stop and target, so this is a display of an
existing fact, not a new calculation.

Cross-option display notes:

- The three primary answers — **R/R**, **P&L** and **Required margin** — are
  surfaced in a summary in Options 1, 3 and 4. Option 2 surfaces **R/R** and
  **Required margin** in its hero; **P&L** moves to the Edge group. The complete
  twelve-result set remains available in every direction; the summary is a
  read-only view of existing values, not a replacement.
- Option 1's mobile summary is sticky, so it stays visible while the input card
  scrolls. Option 3 puts the results before the inputs; every other direction
  keeps inputs before the detailed results.
- New copy is limited to the group labels in Options 2 and 4. The **Long** chip
  reuses `direction.long`; all summary labels reuse existing calculator or field
  copy. If either grouped direction is chosen, `Position`, `Levels`, `Edge`,
  `Prices` and `Risk & costs` must be added to both `src/i18n/en.ts` and
  `fa.ts`.
- The new surfaces are read-only: the sticky summary (Option 1), the answer hero
  (Option 2), the price map (Option 3) and the top summary (Option 4). No new
  control or default changes.

### Option 1 — Workbench

Inputs and results sit side by side on Windows: a five-twelfths input card with
two columns of fields on the left, and a seven-twelfths Results card on the
right. The Results card opens with a three-cell summary — R/R, P&L and Required
margin — then shows the remaining nine answers in a three-column grid. On mobile
the split stacks, the eight fields stay in a two-column grid, and the three-cell
summary becomes a sticky strip above the inputs while the full nine-answer grid
follows below. Focus: enter prices and watch the primary answers without leaving
the form. Trade-off: the mobile summary is a second presentation of three
values from the complete result set, and the sticky strip takes about 110 px of
a phone screen including its header; the summary is a new read-only surface. No
new copy.

- Windows: split workbench; all inputs and all twelve results fit the first
  screen; content height 804 px.
- Mobile: sticky summary + two-column inputs; the results card follows; content
  height 1097 px. The first screen shows the three live answers and the complete
  input card, with the Results header at the fold.
- Mobile: `…/calculations-1-workbench-mobile.png`
- Windows: `…/calculations-1-workbench-windows.png`

### Option 2 — Answer first

A full-width answer hero leads with **2.54R** and **$1,161.84** beside the Long
chip, then the inputs in a compact four-column Windows / two-column mobile card.
All remaining answers are grouped under **Position** (Notional, Unit size),
**Levels** (stop, target and liquidation distances plus liquidation price) and
**Edge** (P&L, break-even win rate, expectancy, recommended risk). Focus: the
risk-sizing answer is the first thing on the page; the grouping makes the
result set easier to scan than one undifferentiated twelve-cell grid. Trade-off:
on mobile the hero scrolls out of view while the lower input fields are being
edited, so there is no persistent live answer; the three group headings are new
copy. **Flagged additions:** hero, group labels, Long chip. The hero uses the
requested R/R + Required margin pair; P&L moves into Edge so all twelve results
remain.

- Windows: hero, full input card and all three groups fit; content height
  804 px.
- Mobile: hero and the full input card fit the first screen; the groups follow;
  content height 1252 px.
- Mobile: `…/calculations-2-answer-first-mobile.png`
- Windows: `…/calculations-2-answer-first-windows.png`

### Option 3 — Position map

The Results card comes first and opens with the three-cell R/R / P&L / margin
summary. A price map then plots liquidation, stop, entry and target: horizontal
on Windows, vertical on mobile, with the stop and target distances and the R/R
on the map. Five remaining answers — Notional, Unit size, Break-even, Expectancy
and Recommended risk — sit underneath. The **Inputs** card follows the results.
Focus: see the geometry of the trade — where the stop and target sit relative to
entry and how far liquidation is — rather than reading distances from tiles.
Trade-off: on mobile the inputs are below the fold, so the page opens on the
result and requires a scroll before editing; the map is a new read-only visual.
The map's segments use raw price distances; the **R/R** label remains the
fee-adjusted metric from the calculator. No new copy; the new visual is flagged.

- Windows: results, map and the inputs' first rows are visible; content height
  885 px, so the page scrolls about 81 px.
- Mobile: the results card fills the first screen and the Inputs card starts
  below; content height 1149 px.
- Mobile: `…/calculations-3-position-map-mobile.png`
- Windows: `…/calculations-3-position-map-windows.png`

### Option 4 — Guided ticket

A summary strip leads with R/R, P&L, Required margin and Long, then three
workflow cards: **Prices** (entry, target, stop plus stop/target distance),
**Risk & costs** (risk, fee, leverage, maintenance plus Notional, Unit size and
liquidation distance/price) and **Edge** (win rate plus break-even, expectancy
and recommended risk). The cards sit three across on Windows and stack on
mobile; **Clear** moves to a page-level footer below the cards. Focus: a guided
order — set the prices, size and cost the position, then judge the edge — with
each answer beside the inputs that drive that stage. Trade-off: the fields are
split across cards and the order changes (prices before risk); the page is the
longest mobile direction (1299 px), and the top summary does not stay visible
while editing lower cards. **Flagged additions:** top summary, group labels and
Long chip; no new inputs or results.

- Windows: summary and all three cards fit; content height 804 px.
- Mobile: summary and the Prices card fit the first screen; Risk & costs and
  Edge follow; content height 1299 px.
- Mobile: `…/calculations-4-guided-ticket-mobile.png`
- Windows: `…/calculations-4-guided-ticket-windows.png`

### Option 5 — Dense calculator

The current input-card → results-card order, compressed: four input columns on
Windows, two on mobile, then all twelve results in a four-column Windows /
two-column mobile grid. The existing result order stays (Required margin, R/R,
P&L and Notional lead), and no summary, map, group label or direction chip is
added. Focus: the smallest change that makes the mobile page materially shorter.
Trade-off: there is still no live answer visible beside the fields; on a phone
the user sees the complete input card, the Results header and the first result
row, then scrolls for the rest. No new copy or read-only surfaces.

- Windows: compact inputs and all twelve results fit; content height 804 px.
- Mobile: full input card and the first result row fit; content height 1059 px.
- Mobile: `…/calculations-5-dense-calculator-mobile.png`
- Windows: `…/calculations-5-dense-calculator-windows.png`

Decision: **Option 2 — Answer first**, amended so the hero shows **R/R and
Required margin** instead of R/R and P&L. P&L moves to the Edge group so all
twelve results remain. Option 1 was the initial recommendation; the owner chose
the answer-first hierarchy with the risk-sizing metric in the hero.

**Chosen:** Option 2 — Answer first, with R/R + Required margin in the hero and
P&L in Edge.

## Settings → Preferences

Images live in `docs/redesign/mockups/settings-preferences/`.

The current page is three cards: **Defaults** (nine fields), **Market data**
(provider, auto-close, notification status, CoinGecko key) and **Interface**
(language; **When closing** on Windows only). It is 1866 px tall on mobile and
1024 px on Windows, and the 896 px column is left-aligned rather than centered.
The nine-field Defaults card mixes trading choices with display choices, the
auto-close trade default sits under Market data, and the “Changes are saved
immediately” note is below every card. The Windows-only close behavior is absent
from the web capture, and the headless capture reports Notifications as
**Blocked** because the browser denied permission.

Shared changes in every direction:

- The 896 px content column is centered; on Option 2 the desktop composition is
  widened to hold a section rail.
- The existing `preferences.footerNote` moves from the bottom to the top of the
  page. The version/platform line stays at the bottom. No copy is added by the
  move.
- Mobile density: Options 1, 2, 3 and 5 pair short numeric fields in two
  columns (account / risk, leverage / fee, maintenance / fees); selects, hinted
  fields, the key and full-width content stay full width. Option 4 keeps one
  setting per row. Controls remain 48 px on touch and 40 px on desktop.
- The Windows design includes **When closing** with **Ask every time**; the
  PWA/mobile design omits it, matching the real platform gate. Because the
  Interface card is last, the field is below the first screen in every Windows
  image; it is present in the built mockups and must be verified by scrolling.
- Notifications is shown as **Not requested**, the real default. The live
  headless capture’s **Blocked** state is a browser-permission artifact, not
  built-in data.
- All values are the app defaults: USD · $, Unspecified, 1000, 1%, 10×, 0.05%,
  0.5%, Included, 30D, Auto, Excluded, empty key, English, Ask every time,
  ClyTrade 0.6.1. No sample data is involved.

New copy is limited to **Trading defaults** and **Display** in Options 1, 2 and
4, and **Trading profile** in Option 3. Both dictionaries must be updated if one
of those directions is chosen. The section navigator in Option 2 reuses
**Defaults**, **Market data** and **Interface**, with the new **Display** label.
The single-card title in Option 5 reuses the existing **Preferences** label.

Structural changes, not new settings: Options 1, 2 and 4 move **Auto-close new
trades** from Market data to Trading defaults. Option 2 adds section navigation.
Option 3 adds a read-only summary. The controls, values, validation, save
behavior and platform gates stay unchanged.

### Option 1 — Grouped defaults

Four cards: **Trading defaults** (default market, account, risk, leverage, fee,
maintenance, fees in risk, auto-close), **Display** (currency, default stats
range), **Market data** (provider, notification status, key) and **Interface**
(language, Windows close). Two-column numeric pairs on mobile, three-column
fields on Windows. Focus: the trading defaults read as one decision set and the
display choices stop interrupting them; the save note is visible before the
first field. Trade-off: the Display card is short on Windows and the page is
1184 px tall, so the Interface card is below the first screen. No new controls.
**Flagged additions:** the two group headings; the auto-close move; the note
move.

- Mobile: the note, the complete Trading defaults card and the Display header
  fit the first screen; content height 1432 px in a 732 px area.
- Windows: Trading defaults, Display and the start of Market data fit; content
  height 1184 px in a 756 px area.
- Mobile: `…/settings-preferences-1-grouped-defaults-mobile.png`
- Windows: `…/settings-preferences-1-grouped-defaults-windows.png`

### Option 2 — Section navigator

The same four groups as Option 1, with a sticky section rail on Windows and a
four-part section bar on mobile. On Windows the rail is a table of contents and
all four cards remain on the page. On mobile the bar switches the one visible
section; the first screen opens on Trading defaults and the other sections are
one tap away. Focus: the shortest mobile path to a specific setting without
hiding the full page on a desktop. Trade-off: the mobile version hides the other
three sections and adds a second navigation row; this is a new interaction and
needs approval. The Windows rail needs anchor/active behavior when implemented.
**Flagged additions:** section rail, section bar, the two group headings, the
auto-close move and the note move.

- Mobile: the note, the four-part section bar and the complete Trading defaults
  card fit; content height 750 px in a 732 px area. All other sections are
  available from the bar.
- Windows: the rail plus Trading defaults, Display and the start of Market data
  fit; content height 1184 px in a 756 px area.
- Mobile: `…/settings-preferences-2-section-navigator-mobile.png`
- Windows: `…/settings-preferences-2-section-navigator-windows.png`

### Option 3 — Trading profile

A read-only **Trading profile** card leads with account size, risk per trade,
leverage and fee per side, followed by the current three cards unchanged in
grouping and order. Focus: answer “what are my current trading defaults?” before
editing them; the profile mirrors the four values most used by the calculator.
Trade-off: the four values are duplicated in the Defaults card below, the
profile occupies most of the top of the first screen, and it does not solve the
nine-field Defaults group. No new controls. **Flagged additions:** the profile card; the note move.

- Mobile: the note, the full Trading profile and the start of Defaults fit;
  content height 1574 px in a 732 px area.
- Windows: the profile, Defaults and the start of Market data fit; content
  height 1152 px in a 756 px area.
- Mobile: `…/settings-preferences-3-trading-profile-mobile.png`
- Windows: `…/settings-preferences-3-trading-profile-windows.png`

### Option 4 — Settings rows

The four grouped cards, but each setting is a row: label and hint on the left,
control on the right on Windows, stacked on mobile. Focus: read the explanation
beside the control instead of under it; the form becomes a settings list rather
than a field grid. Trade-off: this is the longest direction — 2024 px on mobile
and 1379 px on Windows — and the row label style departs from the uppercase
field labels. No new controls. **Flagged additions:** the two group headings,
the auto-close move and the note move.

- Mobile: the note, the Trading defaults header and the first five rows fit;
  content height 2024 px in a 732 px area.
- Windows: the eight Trading defaults rows and the start of Display fit;
  content height 1379 px in a 756 px area.
- Mobile: `…/settings-preferences-4-settings-rows-mobile.png`
- Windows: `…/settings-preferences-4-settings-rows-windows.png`

### Option 5 — Compact ledger

One **Preferences** card with three sections separated by rules: **Defaults**
(the current nine fields), **Market data** (provider, auto-close, notification
status, key) and **Interface**. Numeric pairs use two columns on mobile; three
columns on Windows. Focus: the smallest change that shortens the page and keeps
every section visible. Trade-off: it keeps the nine-field Defaults grouping and
the auto-close placement, so it does not improve the information architecture;
the single card also relies on section rules rather than card boundaries. No new
controls or copy. **Flagged changes:** the note move and the density change.

- Mobile: the note and most of the Defaults section fit; the Market data header
  is at the fold; content height 1298 px in a 732 px area.
- Windows: Defaults, Market data and the key fit; the Interface header is at the
  fold; content height 922 px in a 756 px area.
- Mobile: `…/settings-preferences-5-compact-ledger-mobile.png`
- Windows: `…/settings-preferences-5-compact-ledger-windows.png`

Recommendation: **Option 1 — Grouped defaults**. It fixes the grouping and the
buried save note without adding navigation or hiding sections; the mobile page
drops from 1866 px to 1432 px and the first screen contains the complete Trading
defaults card. Choose Option 5 if the priority is the shortest all-visible page
and no new copy; Option 2 if section finding on a phone matters more than keeping
every section visible.

**Chosen:** Option 1 — Grouped defaults

## Settings → Themes

Images live in `docs/redesign/mockups/settings-themes/`.

The current page is three theme cards (Light, Dark, OLED) in a one-, two- or
three-column grid, followed by the Accent card with six 40 px primary circles,
then the `themes.footer` note. It is 916 px tall on mobile and 500 px on Windows,
the 896 px column is left-aligned, and there is no page heading beyond the
topbar and subtab. The theme previews are a dot and two bars; the accent circles
show only the primary color even though the copy promises primary, secondary and
tertiary families. The current state is **Dark + Blue**.

Shared changes in every direction:

- The 896 px column is centered. Option 2 widens the desktop composition to
  1120 px for the preview-and-controls split.
- The existing `themes.footer` note moves from the bottom to the top. No copy is
  added by the move; the page still has no version line, matching the current
  page.
- Every theme card gets a read-only abstract mini-app preview: a top bar, a
  surface card, a small bar chart and a primary button. The Light preview uses
  light-theme tokens, the Dark preview dark tokens and the OLED preview pure
  black. The previews use the current accent and contain no values, so no sample
  data is involved.
- The accent buttons show the primary, secondary and tertiary triad, matching
  the existing accent description. The current theme and accent keep a check in
  addition to the border, so selection is not conveyed by color alone.
- The **Themes** section label reuses `nav.themes`; **Accent**, the accent
  description, all three theme labels/descriptions and the footer note are
  existing copy. No new copy is required and no dictionary changes are expected.
- All three themes and all six accents remain available; selection behavior,
  defaults and the platform behavior stay unchanged. No new settings or controls
  are introduced. The only new content is the read-only preview surfaces and the
  accent triads.

**Flagged additions:** the richer theme previews in every option, the large
read-only preview in Option 2, the accent triads and active checks, the note
move, and the **Themes** section label in its new position. There is no new
copy and no new control.

### Option 1 — Theme gallery

Three larger theme cards, each with a rich preview and the existing label and
description, followed by the Accent card with six triad swatches. Focus: compare
all three themes at once and keep the current gallery structure. Trade-off: on
mobile the accent section sits below the three cards and the page scrolls;
on Windows the content still ends well above the bottom of the window. No new
controls. **Flagged additions:** the richer previews, the accent triads, the
active checks and the note move.

- Mobile: all three theme cards fit in the first screen; the Accent card is
  below the fold; content height 1035 px in a 732 px area.
- Windows: all three cards and the complete Accent card fit; content height
  477 px in a 756 px area.
- Mobile: `…/settings-themes-1-gallery-mobile.png`
- Windows: `…/settings-themes-1-gallery-windows.png`

### Option 2 — Live preview

A large read-only preview of the current Dark + Blue combination, with the three
theme rows and the six accent swatches beside it on Windows and below it on
mobile. Focus: see the current combination at a useful size and reach every
control in one screen. Trade-off: the preview only shows the current theme, so
the three theme rows are compact thumbnails rather than full comparisons, and
the preview duplicates what the app already shows when a choice is made. This is
the only direction with a new read-only preview surface. No new controls.
**Flagged additions:** the large preview, the compact theme rows, the accent
triads, the active checks and the note move.

- Mobile: the note, the preview, all three theme rows and all six accents fit
  with an 8 px scroll; content height 740 px in a 732 px area.
- Windows: the preview and the complete controls card fit; content height 448 px
  in a 756 px area.
- Mobile: `…/settings-themes-2-live-preview-mobile.png`
- Windows: `…/settings-themes-2-live-preview-windows.png`

### Option 3 — Accent first

The Accent card leads, with large two-column triad swatches on mobile and six
across on Windows; the three themes follow in a compact card. Focus: make the
accent the primary choice and keep the theme as a secondary, compact decision.
Trade-off: the theme comparison is de-emphasized and the mobile page is the
longest of the five. No new controls. **Flagged additions:** the accent-first
order, the larger triad swatches, the richer theme previews, the active checks
and the note move.

- Mobile: the note, the complete Accent card and the start of the Themes card
  fit; content height 1076 px in a 732 px area.
- Windows: the Accent card and the complete Themes card fit; content height
  543 px in a 756 px area.
- Mobile: `…/settings-themes-3-accent-first-mobile.png`
- Windows: `…/settings-themes-3-accent-first-windows.png`

### Option 4 — Theme compare

Light and Dark sit side by side as large previews, with OLED as a compact
full-width row beneath them and the Accent card last. Focus: the common
Light/Dark decision gets a direct, large comparison. Trade-off: OLED, a real
third theme, is visually secondary, and the Accent card is below the fold on
mobile. No new controls. **Flagged additions:** the Light/Dark comparison, the
OLED row, the richer previews, the accent triads, the active checks and the note
move.

- Mobile: Light, Dark and the OLED row fit in the first screen; the Accent card
  is below the fold; content height 1001 px in a 732 px area.
- Windows: the two large cards, the OLED row and the complete Accent card fit;
  content height 575 px in a 756 px area.
- Mobile: `…/settings-themes-4-theme-compare-mobile.png`
- Windows: `…/settings-themes-4-theme-compare-windows.png`

### Option 5 — Appearance list

One card: three theme rows with 56 × 44 px thumbnails, then the Accent section
with six triad swatches. Focus: the shortest page, with every theme and accent
visible at once. Trade-off: the theme previews are small thumbnails, so the
page is a compact settings list rather than a visual comparison. No new
controls. **Flagged additions:** the theme rows, the thumbnails, the accent
triads, the active checks and the note move.

- Mobile: the whole card fits without scrolling; content height 732 px in a
  732 px area.
- Windows: the whole card fits; content height 452 px in a 756 px area.
- Mobile: `…/settings-themes-5-appearance-list-mobile.png`
- Windows: `…/settings-themes-5-appearance-list-windows.png`

Recommendation: **Option 1 — Theme gallery**. It fixes the two clear problems
in the current page — the tiny, low-information previews and the left-aligned
column — while keeping all three themes comparable and all six accents together.
Choose Option 2 if the desktop should be filled and the whole page should fit on
one mobile screen; Option 5 if the shortest all-visible page matters more than
large previews. Options 3 and 4 deliberately trade theme comparison for accent
emphasis and a Light/Dark comparison respectively.

**Chosen:** Option 1 — Theme gallery

## Settings → Data Controls

Images live in `docs/redesign/mockups/settings-data-controls/`.

The current page is four cards — **Export**, **Import**, **Sample data** and
**Reset** — in that order. It is 852 px tall on mobile and 656 px on Windows, the
896 px column is left-aligned, and there is no page note or data summary. The
reset is an ordinary card with a danger button; the Export and Import cards are
separate even though they are one backup/restore job. On mobile the reset button
is below the first screen. The conditional **Install** card is absent in the
headless capture because the browser is not installable; when present it sits
above Export and is unchanged by every direction. The success/error message and
the two confirmation sheets are not part of the page mockups and are unchanged.

Shared changes in every direction:

- The 896 px column is centered. No direction widens the page.
- Options 1, 2 and 4 add a local-first note; Option 3 puts the same warning in
  the Backup card; Option 5 adds no note and no copy. The existing reset
  description already says “Export first — there is no undo.”
- The destructive action is visually isolated as a **Danger zone** in Options
  1–4. Option 5 uses a red-tinted Reset row inside the single card. The
  confirmation sheet, the button label and the behavior stay unchanged.
- The Import mode remains **Merge** by default with **Replace** available. The
  file picker, merge/replace behavior, busy states, messages and sheets are
  unchanged. Option 4 changes only the presentation of the mode choice.
- No sample financial data is shown. Option 2's counts are the built-in sample
  data totals (18 trades, 6 assets, 0 alert rules, 0 alert history); the other
  directions show no counts.
- The current **Dark + Blue** theme is used throughout. No version line is added
  to the page.

New copy is required in Options 1–4; Option 5 adds none. Both dictionaries must
be updated if a direction with new copy is chosen. Option 2 also adds read-only
data counts and the queries behind them; Option 4 adds a mode-card control in
place of the segmented control, with the same two values.

### Option 1 — Backup & restore

A local-first note, then one **Backup & restore** card with Export and Import
sections, then Sample data, then a **Danger zone** card. On Windows the backup
card splits into two columns; on mobile the sections stack. Focus: pair the two
backup actions and make the reset unmistakably separate. Trade-off: the backup
card is denser and the mobile reset button is still below the first screen; the
page only drops from 852 px to 845 px. No new controls. **Flagged additions:**
the page note, **Backup & restore**, **Danger zone**, the two-column backup card
and the danger styling.

- Mobile: the note, the complete Backup & restore card and Sample data fit; the
  Danger zone header is at the fold; content height 845 px in a 732 px area.
- Windows: all three cards fit; content height 578 px in a 756 px area.
- Mobile: `…/settings-data-controls-1-backup-restore-mobile.png`
- Windows: `…/settings-data-controls-1-backup-restore-windows.png`

### Option 2 — Data overview

A **Your data** card leads with 18 trades, 6 assets, 0 alert rules and 0 alert
history, a local-first line and the primary Export backup button; Import, Sample
data and the Danger zone follow. Focus: show what is on the device before the
user exports or resets it. Trade-off: this adds new read-only counts, queries and
copy, and it is the second-longest direction. The counts are sample-data totals,
not a claim about every user's store. No new controls. **Flagged additions:** the
overview card and counts, the local-first line, **Your data**, the metric labels,
**Danger zone** and the danger styling.

- Mobile: the overview, Import and Sample data fit; the Danger zone is below the
  fold; content height 914 px in a 732 px area.
- Windows: all four cards fit with 23 px of page scroll; content height 731 px in
  a 756 px area.
- Mobile: `…/settings-data-controls-2-data-overview-mobile.png`
- Windows: `…/settings-data-controls-2-data-overview-windows.png`

### Option 3 — Safety-first

A **Backup** card leads with Export and a red warning, then Import, Sample data
and the Danger zone. Focus: make protecting the data the first instruction and
keep the reset last. Trade-off: it keeps Export and Import separate and adds no
data summary; it is the shortest mobile direction by only 40 px. No new controls.
**Flagged additions:** **Backup**, the red warning line, **Danger zone** and the
danger styling.

- Mobile: the Backup card, Import, Sample data and the Danger zone header fit;
  the reset button is below the fold; content height 812 px in a 732 px area.
- Windows: all four cards fit; content height 650 px in a 756 px area.
- Mobile: `…/settings-data-controls-3-safety-first-mobile.png`
- Windows: `…/settings-data-controls-3-safety-first-windows.png`

### Option 4 — Restore flow

A **Restore** card leads with two numbered steps: choose Merge or Replace as
mode cards with short explanations, then choose a backup file. Export, Sample
data and the Danger zone follow. Focus: make the import decision explicit before
the file picker. Trade-off: this is the longest direction and the danger action
is below the fold on both platforms; it also adds a new control representation
and copy for a flow that is currently one segmented control. **Flagged
additions:** the numbered steps, the mode cards, the mode descriptions, the page
note, **Danger zone** and the danger styling.

- Mobile: the note, the complete Restore card and the Export card fit; Sample
  data and the Danger zone are below the fold; content height 976 px in a 732 px
  area.
- Windows: Restore, Export and Sample data fit; the Danger zone is below the
  fold; content height 783 px in a 756 px area (831 px including the danger card).
- Mobile: `…/settings-data-controls-4-restore-flow-mobile.png`
- Windows: `…/settings-data-controls-4-restore-flow-windows.png`

### Option 5 — Compact list

One **Data controls** card with four rows: Export, Import, Sample data and a
red-tinted Reset row, each with its existing description and action. Focus: keep
everything in one card and put every action in a single list. Trade-off: it is
the shortest Windows direction but slightly longer than the current page on
mobile (877 px vs 852 px) because the long descriptions remain; the reset button
is still below the mobile fold. No new copy and no new controls. **Flagged
changes:** the single card, the rows and the danger row styling.

- Mobile: Export, Import, Sample data and the Reset header fit; the reset button
  is below the fold; content height 877 px in a 732 px area.
- Windows: the whole card fits; content height 534 px in a 756 px area.
- Mobile: `…/settings-data-controls-5-compact-list-mobile.png`
- Windows: `…/settings-data-controls-5-compact-list-windows.png`

Recommendation: **Option 1 — Backup & restore**. It pairs the two backup actions,
adds the missing local-first warning, and isolates Reset without introducing a
new control or a new data summary. Choose Option 3 if the shortest mobile page
matters most; Option 5 if no new copy is the priority and the Windows layout is
the main target; Option 2 if users need to see what is stored before exporting or
resetting; Option 4 if restoring a backup is the primary task.

**Chosen:** Option 4 — Restore flow

## Settings → Documentation

Images live in `docs/redesign/mockups/settings-documentation/`.

The current page is 13 docs in three cards — **Basics** (4), **Features** (8) and
**Calculators** (1). It is 1004 px tall on mobile and 1020 px on Windows, the
896 px column is left-aligned, and there is no page heading, intro, search,
category navigation or desktop reader. Rows are 56 px, summaries are one line
and truncate, and every row opens the same **Sheet** reader: a full-screen
bottom sheet on mobile and a 680 px centered modal on Windows. The sheet title
and the first Markdown H1 repeat the same title. There is no sample data on this
page; the 13 guides and both locales are unchanged.

Shared notes:

- No direction adds, removes or reorders a doc. All 13 guides and the three
  group labels stay. The markdown bodies and both dictionaries stay unchanged
  except for the new copy flagged below.
- Options 1, 2, 4 and 5 keep the current Sheet reader, including the repeated
  doc title. Option 3's Windows reader shows the title once; its mobile side
  keeps the sheet. Hiding the duplicate H1 in the sheet would be a small reader
  change and is flagged separately, not assumed.
- The page stays static and local-first. No sample data is involved. Dark + Blue
  is used throughout; no version line is added.
- All directions center the column. Options 1, 2, 4 and 5 stay at 896 px;
  Option 3 widens the desktop page to 1120 px for the index/reader split.

### Option 1 — Library index

An intro line and guide count above the same grouped cards. On Windows the
three cards become a two-column index (Basics and Calculators left, Features
right); mobile keeps the current single column. Focus: make the desktop index
shorter and give the page a short orientation line without changing any
interaction. Trade-off: the intro and count are new copy, the 440 px columns
truncate summaries sooner, and mobile only gains the intro. No new controls.
**Flagged additions:** the intro, **13 guides** and the two-column Windows grid.

- Mobile: intro, Basics, Features and part of Calculators; content height
  1007 px in a 732 px area.
- Windows: all three cards fit; content height 542 px in a 756 px area.
- Mobile: `…/settings-documentation-1-library-index-mobile.png`
- Windows: `…/settings-documentation-1-library-index-windows.png`

### Option 2 — Search & categories

A search field and All / Basics / Features / Calculators chips above the
two-column index. Focus: make 13 guides findable without scanning three cards.
Trade-off: this is new functionality — a live search, category filtering and a
no-results state — not just a visual change. No new docs. The search icon,
placeholder, **All** chip and **No guides found.** state are new copy; the other
chips reuse existing group labels. The sheet reader is unchanged. **Flagged
additions:** the search control, category filter chips, no-results state and the
two-column grid.

- Mobile: search, chips, Basics, Features and part of Calculators; content
  height 1063 px in a 732 px area.
- Windows: search, chips and all three cards fit; content height 610 px in a
  756 px area.
- Mobile: `…/settings-documentation-2-search-categories-mobile.png`
- Windows: `…/settings-documentation-2-search-categories-windows.png`

### Option 3 — Master-detail

On Windows, a 1120 px split: a grouped index on the left with Getting Started
selected, and the full Getting Started guide on the right. The reader shows the
title once, the summary, and the existing body; the page uses the empty right
side that the current 896 px column leaves. On mobile the index replaces the
cards and the existing sheet reader is kept. Focus: reading and moving between
guides without opening a modal on desktop. Trade-off: this changes the reader
interaction and the mobile index drops summaries. No new docs and no new copy.
**Flagged additions:** the desktop split, the persistent reader, the selected
state and the mobile index-only layout. The Windows reader removes the duplicate
title; the mobile sheet still repeats it.

- Mobile: the complete index fits without scrolling; content height 732 px in a
  732 px area.
- Windows: the split is 740 px tall in a 756 px page area, with 32 px of page
  scroll; the reader is 738 px tall and shows the full Getting Started guide.
- Mobile: `…/settings-documentation-3-master-detail-mobile.png`
- Windows: `…/settings-documentation-3-master-detail-windows.png`

### Option 4 — Start here

A featured **Start here** card for Getting Started above the grouped cards;
Getting Started is removed from the Basics card so it is not listed twice.
Basics is three docs, Features eight and Calculators one. Focus: give new users
one obvious entry point. Trade-off: this adds promotional content and new copy,
and the mobile page is the longest direction. The featured button opens the
existing sheet; no new reader. **Flagged additions:** the featured card, the
**Start here** label, the promo line, the **Open guide** button and the Basics
reorganization.

- Mobile: the featured card, Basics, Features and part of Calculators; content
  height 1100 px in a 732 px area.
- Windows: the featured card and all three cards fit in two columns; content
  height 686 px in a 756 px area.
- Mobile: `…/settings-documentation-4-start-here-mobile.png`
- Windows: `…/settings-documentation-4-start-here-windows.png`

### Option 5 — Compact index

One card with Basics, Features and Calculators as internal sections and the same
13 rows. Focus: remove the three-card chrome and keep the exact current copy and
interactions. Trade-off: no visual entry point or orientation, and both
platforms still scroll; it is shorter than the current page but not a reading
improvement. No new copy and no new controls. **Flagged changes:** the single
card and internal group headings only.

- Mobile: Basics, Features and part of Calculators; content height 873 px in a
  732 px area.
- Windows: Basics, Features and most of Calculators; content height 895 px in a
  756 px area.
- Mobile: `…/settings-documentation-5-compact-index-mobile.png`
- Windows: `…/settings-documentation-5-compact-index-windows.png`

Recommendation: **Option 1 — Library index** is the safe improvement: it gives
the page a short intro and a two-column desktop index without new controls, and
the current sheet keeps working. Choose **Option 3 — Master-detail** if the
desktop reading experience is worth changing the reader interaction; it uses the
empty right side and fixes the duplicate title on Windows. Choose **Option 2**
if findability matters more than keeping the current functionality; **Option 4**
if onboarding is the priority; **Option 5** if no new copy is the priority.

**Chosen:** Option 4 — Start here

## v0.9 house-style refresh (2026-12-04)

The page directions above stayed. v0.9 rebuilt the visual layer around the
current `design` skill house style, with no new product surface.

- **Palette.** Fixed neutrals independent of the active accent, the six accent
  families, `primary-surface`/`primary-line` feature roles, `outline-soft` and
  new profit/loss/warning tones. One accent feature panel per screen only where
  a true hero exists: Journal stats net PnL, Portfolio totals, Calculator R/R,
  Documentation "Start here" and the Alerts review count. Journal overview has
  none.
- **Type.** JetBrains Mono for Latin, Vazirmatn for Persian, and a shared
  label/micro/title/heading/display scale. Labels are uppercase with wider
  tracking; Persian disables both.
- **Density.** 48px mobile / 64px desktop top bar, 36px table rows, 56/64px
  grouped rows, 40px desktop controls / 48px touch targets.
- **Lists.** Trades, holdings and alert activity are full-content feed cards
  with an 8px gap. Active alert rules and settings are grouped panels, and the
  allocation legend is a compact 36px table.
- **Overlays.** Sheets gained a drag handle; filters, trade/asset/alert forms,
  delete confirmation and the documentation reader follow the same type,
  density and surface rules.
- **Verification.** 72 mockups under `screenshots/v0.9/` (10 pages × 3 themes ×
  desktop/mobile, plus six overlays on both viewports); the folder is
  gitignored and the approved captures are not release artifacts.
