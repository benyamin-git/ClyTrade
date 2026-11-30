# Journal

## What it is for

The journal tracks futures and perp trades: entries, exits, stops, targets,
fees, notes and tags. It calculates per-trade metrics and aggregates them in
Stats.

## Overview

- The snapshot at the top is always the whole journal: total trades, net PnL,
  win rate, average R and open risk, with the counts that qualify each number.
  It does not follow the list filters; **All trades** is literal.
- **Add trade** opens a form with the same inputs you would use on an exchange.
- For a new trade, **Entry price** is prefilled from the live price once the
  symbol is mapped. With the market left Unspecified, the **Market symbol**
  picker still appears; choosing a symbol records it as Crypto.
- **All / Open / Closed** above the list narrows the trades below. It is the
  same status value as the filter sheet, and it never changes the snapshot.
- **Open** trades are marked until an exit price is filled in. An open row shows
  its target and stop; a closed row shows entry → exit, net PnL and R multiple.
- Row metrics (net PnL, R multiple) are derived, never entered by hand.
- Tap a trade row to edit it. **Edit** and **Delete** sit beside the row; Delete
  asks for confirmation.

## Auto-close

- **Auto-close** closes a trade when its target or stop is reached. The switch
  lives in the trade form and defaults to Preferences → **Include auto-close
  for new trades**; each trade can override it.
- A close needs a fresh live price (under 15 minutes old) and exactly one level
  hit. If both levels are crossed in one refresh, the trade stays open and
  Alerts asks you to choose the level.
- The close uses the exact target or stop as the exit price, sets the close time
  to when the hit was detected, adds the `auto-closed` tag (shown as
  `#auto-closed` in the row) and appends a localized note:
  `Auto-closed SOLUSDT at 150 (Target hit).` The tag is a normal tag, so it can
  be filtered or removed.
- Editing a close works like any other edit: open the trade, change the exit
  price, close date or note, and save. Nothing is locked after an automatic
  close; the tag and note are a record, not a constraint.
- See **Alerts** for the price providers, review items and background limits.

## Stats

- The equity curve leads the page. Its header carries the selected period and
  net PnL; its footer shows the closed and open trade counts and the first and
  last trade in the range.
- Filters by time range (7D / 30D / 90D / YTD / All).
- The metric strip shows win rate, profit factor, average R, average win/loss
  and best/worst. Each label also states what it is measured over; closed-trade
  counts are shown beside the averages.
- The per-trade PnL chart sits below the curve and keeps its **Trade start–end**
  action.
- Every number and chart follows the filters, including the period.

## Filtering

- A **Filters** button above the list opens the sheet, which holds search,
  markets, direction, status, tags, strategies, dates, price & size,
  performance, outcome and presence (has stop / target / notes / tags)
  conditions. Changes apply live.
- The **All / Open / Closed** control above the list shares the sheet's status
  value and narrows only the list. The snapshot stays all-time.
- On the list the button shows a badge with the number of active groups; the
  sheet's section headers show where those groups are. Sections start collapsed
  and a section with an active filter opens on first view.
- Stats keeps its time-range control (7D / 30D / 90D / YTD / All) inline next to
  the Filters button; the same control also appears in the Stats sheet.
  **Clear all** restores it to the preference default.
- Filters are per page and are dropped when you leave the tab, so returning
  always shows every trade. Stats totals, win rate and charts follow the filtered
  set; the Overview snapshot does not.
- See **Filtering** under Features for how conditions combine, the Min/Max number
  ranges and the filtered-empty state.

## Why it works this way

- **The snapshot is a baseline, not another filtered total.** It answers "how is
  the journal doing overall?" while the list answers "show me these trades". The
  All trades label makes that scope explicit, and the status control narrows only
  the list.
- **One status, two places.** The segmented control and the filter sheet share
  the same status value, so the page cannot disagree with itself.
- **Derived data stays out of the form.** You enter what happened; ClyTrade
  computes what it means. This keeps entries fast and consistent.
- **Every metric has one definition.** The same calculation module is used in
  the row, in Stats and in the in-app documentation.
- **R depends on your risk definition.** By default the R denominator is the
  stop risk plus the trade's fees, so a trade that risks 1 and pays 0.5 in fees
  needs +1.5 to be 1R. Switch it off in Settings → Preferences to divide by the
  stop risk alone.
- **Notes and tags are optional but first-class.** Patterns only become visible
  when trades are labelled.
