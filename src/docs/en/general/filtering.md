# Filtering

## What it is for

Every list and every stats view in the Journal and the Portfolio can be narrowed
down without leaving the page. The filters are the same idea in both places: a
single **Filters** button that opens a sheet holding the filter controls for that
page. There are two deliberate exceptions: the Journal Stats time range and the
Journal Overview status control stay inline because they are the most frequent
cuts.

## The Filters button

- Each page shows one compact **Filters** button above its table or charts. The
  button is the main filter affordance on the page.
- The Journal Overview keeps a **status** segmented control (All / Open / Closed)
  beside the list. It shares its value with the sheet's status section and narrows
  only the list; the snapshot above it always describes every trade.
- Journal Stats keeps its time range next to the button, because period is the
  most frequent cut; the same range still appears as a sheet section.
- When filters are active the button shows a badge with the number of active
  groups, so you can tell at a glance that the page is narrowed without opening
  anything.
- Clicking the button opens the sheet. **Clear all** in the sheet footer empties
  every filter on the page at once.

## The sheet

- The sheet is the home for every condition: search, markets, direction, status,
  dates, price & size, performance, outcome, tags, strategies and presence (has
  stop / target / notes / tags). The Journal Stats sheet also carries the time
  range (7D / 30D / 90D / YTD / All).
- Conditions are grouped into collapsible sections. A section header shows how
  many of its fields are set.
- Sections start **collapsed**, so the sheet opens tidy. A section that already
  has an active filter opens automatically the first time you open the sheet
  after arriving on the page; after that your own collapse and expand choices are
  respected until you leave the page.
- Changes apply live. There is no Apply or OK button; closing the sheet with
  **Done** only hides it. The table and the charts update as you type and toggle.
- Journal Stats keeps its time-range control inline next to the Filters button,
  because period is the most frequent cut; it still appears in the sheet as a
  section. The Journal Overview status segmented control stays above the list and
  shares `filters.status` with the sheet. **Clear all** restores every control,
  including the Stats range, to the page default rather than to All.

## How conditions combine

- Different sections are combined with **AND**. A trade must satisfy the dates,
  the direction and the outcome at the same time.
- Multiple values inside one section are combined with **OR**. Selecting Crypto
  and Forex shows trades in either market, not only trades that are somehow
  both. The same applies to tags and strategies.
- **Outcome is a single choice.** Wins, losses and break-even are mutually
  exclusive, so the outcome control is a row of independent buttons rather than a
  multi-select: choose one to narrow the list, and tap the active one again to
  clear it and see every outcome. There is no "all" button, because leaving the
  group untouched already means all.
- **The multi-select lists are plain toggle buttons.** Markets, tags and
  strategies are a set of independent buttons; tap one to add a value and tap it
  again to remove it. They have no search boxes of their own. The **Search**
  section is the single place to type: in the Journal it matches symbol,
  strategy, note and tags; in the Portfolio it matches symbol, name and note.
- Numeric fields are ranges, entered as two **Min** and **Max** number inputs.
  Leave an end blank for no bound on that side; leave both blank for no
  constraint. The placeholder shows the smallest and largest value in the data,
  so you can see the domain before you type. Values are taken exactly as typed —
  they are not snapped or clamped to the data.
- Presence filters offer three states: **Any**, **Has** and **Missing**. A
  missing field is a value in its own right, not a value to skip — being able to
  find trades with no stop is as useful as finding trades that have one.
- If a numeric field has no usable range (every value is the same, or there are
  no records), its inputs are disabled with a short note instead of pretending to
  accept a bound.

## Why it works this way

- **One tidy home.** A persistent quick bar and a row of removable chips read as
  heavy on the real screens: they compete with the table and the charts for
  vertical space. Moving every condition into the sheet gives the dense trading
  views back their room, and keeps the one piece of always-visible state — the
  badge — that actually matters. The two inline controls are the exception that
  earns its space: period and trade status are the cuts people make constantly,
  and putting them one tap away would slow the most common workflow.
- **One status, two places.** The Journal Overview control and the sheet section
  edit the same value. The control does not fork the filter state; it is another
  view of it, so closing the sheet never leaves the page disagreeing with itself.
- **The Overview snapshot is a baseline.** The snapshot always describes every
  trade, even when the list is narrowed, so its **All trades** label is literal.
  It answers "how is the journal doing?" while the list answers "show me these
  trades." The Stats page is where every number follows the filters.
- **Collapsed by default, open when active.** Opening the sheet used to unfold
  every section at once, which was more noise than help. Starting collapsed keeps
  it calm, while auto-opening a section that hides an active filter makes the
  current state visible instead of hidden one level down.
- **Per page, not global.** The trade list, the trade stats, the asset list and
  the asset stats each keep their own filters. Narrowing the Journal should not
  quietly change the Portfolio, and exploring stats should not disturb the list
  you were working in.
- **Reset when you leave.** Filters are held in memory while the page is open
  and dropped when you navigate away. A filter you set last week should not
  surprise you by hiding today's data — coming back to a tab always shows the
  full picture. This is also why the market filter starts on All markets rather
  than on your default market: a preference for new records must not hide
  existing ones.
- **Filtered totals are real totals.** On the Stats pages and the Portfolio
  overview, the headline numbers and every chart are computed from the filtered
  rows, not from the whole table. If you filter to one strategy, the PnL, win
  rate and equity curve describe that strategy. A total that ignored the filter
  would be a different, and misleading, number. The Journal Overview snapshot is
  the exception described above: it is the unfiltered baseline.
- **The badge makes filters visible.** Hidden active filters are the main way
  list views confuse people. The badge on the button is the always-visible signal
  that the page is narrowed, and the per-section counts inside the sheet show
  exactly where.
- **An empty result is explained.** When records exist but none match, the table
  and the stats show "No trades match your filters" or "No assets match your
  filters" with a **Clear all** action, distinct from the message shown when
  there is no data at all. The two situations need different next steps.
