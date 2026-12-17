# Journal

## What it is for

The journal tracks futures and perp trades: entries, exits, stops, targets, fees, notes and tags. It derives per-trade metrics and aggregates them in Stats.

## Overview

- The snapshot at the top always describes the whole journal: total trades, net PnL, win rate, average R and open risk, with qualifying counts. It does not follow list filters; **All trades** is literal.
- The win-rate hint includes break-even trades, for example `2W · 1L · 1BE`, without changing the win-rate calculation (wins divided by closed trades).
- **Add trade** opens the exchange-style form. For a new trade, Entry price prefills from the live price once mapped. While the market is Unspecified, the Market symbol picker still appears; choosing a symbol records it as Crypto. Unambiguous symbols still show the picker so you can confirm or change the provider mapping.
- **All / Open / Closed** above the list narrows only the list and shares its status value with the filter sheet.
- Open trades show target and stop; closed rows show entry → exit, net PnL and R multiple. Row metrics are derived, never entered.
- Tap a row to edit on touch; edit and delete actions stay beside rows. Delete asks for confirmation and keeps the sheet open with an error if the delete fails.

## Validation, dates and duration

- Opened and Closed are date fields; edits preserve the stored clock time, while new trades use the chosen date at local day start. A closed date before opened is rejected, and an exit price requires a closed date (and vice versa).
- Stop and target must be on the correct side of entry for the selected direction (Long stop below entry/target above; Short stop above entry/target below) and strictly positive. Errors appear inline and clear as you edit.
- Tags split on commas or Persian commas, trim spaces, drop empties and dedupe case-insensitively while keeping the first spelling.
- The duration filter is entered in **days** with decimals allowed (for example `0.5` is 12 hours); bounds convert between days and stored milliseconds.

## Auto-close

- Auto-close is offered only for **open crypto trades with a provider mapping and at least one target or stop**. For non-crypto, closed, unmapped or level-less trades the toggle is disabled with a visible reason, and saving normalizes `autoClose` off.
- The form default comes from Preferences → Include auto-close for new trades.
- A close needs a fresh live price (under 15 minutes old) and exactly one level hit. If both levels cross in one refresh, the trade stays open and an Alerts gap review lets you choose target or stop.
- The close uses the exact target/stop as exit price, sets the close time to detection time, adds the `auto-closed` tag (shown as `#auto-closed`) and appends a localized note naming the symbol, level, reason, market price and time, for example: `Auto-closed SOLUSDT at 150 (Target hit) with market price 150.2 on …`.
- Every close remains editable: change exit price, close date or note; the tag and note are a record, not a lock.

## Stats

- The equity curve leads the page, with selected period, net PnL, closed/open counts and first/last trade.
- Time range controls 7D / 30D / 90D / YTD / All are available below the filter row on Stats and in the Stats filter sheet.
- The metric strip shows win rate (with W/L/BE breakdown), profit factor, average R, average win/loss and best/worst over closed trades; labels explain the scope.
- The per-trade PnL chart keeps its trade start–end action; every number and chart follows the filters including range.

## Filtering and why it works this way

Filters live in the **Filters** sheet (search, markets, direction, status, tags, strategies, dates, price/size, duration, performance, outcome, presence). Changes apply live; active groups show a badge and auto-open once. Filters are page-local and reset when leaving. Stats totals follow filters; the Overview snapshot is the unfiltered baseline. Derived data stays out of the form, every metric has one definition, and R uses the Preferences **Include fees in risk** setting to decide whether fees enter the R denominator. Notes and tags make trade patterns visible.
