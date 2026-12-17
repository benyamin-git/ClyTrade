# Journal

## What it records

The Journal records futures and perp trades. **Add trade** opens the form with:

- Symbol, Market (defaults from Preferences; choosing a mapped symbol while Market is Unspecified records it as Crypto), and Direction (long or short).
- Entry price greater than 0, Size greater than 0, Leverage at least 1, and Fees (total absolute cost, 0 or more).
- Optional Stop and Target prices that are positive and on the correct side of entry for the direction (long: stop below entry and target above; short: stop above entry and target below).
- A required Opened date and, when closed, Closed date and Exit price together (Exit price greater than 0 and closed date not earlier than opened).
- Strategy, Notes and Tags. Tags split on commas or Persian commas, trim spaces, drop empty items and dedupe case-insensitively while keeping the first spelling.

For a new trade, Entry price prefills from the live quote once the symbol is mapped, as long as you have not typed Entry price yourself; typing wins. The symbol mapping picker appears for Crypto or Unspecified markets once a symbol has candidates. Unambiguous symbols can still be confirmed or changed, and ambiguous symbols require a choice.

## Dates and derived metrics

Opened and Closed are date-only fields; editing a date preserves the stored clock time. Strategy and notes are trimmed, with empty values stored as blank; tags are normalized as described above. Metrics are always derived from the trade values and never entered.

## Overview and list

- The overview snapshot always covers all trades, not the filtered list: total trades, net PnL, win rate, average R and open risk, with the open-position count and open-without-stop count. **All trades** is literal.
- The win-rate hint shows `W · L · BE` (for example `2W · 1L · 1BE`) without changing the formula: wins divided by closed trades.
- **All / Open / Closed** above the list narrows only the list and shares its status value with the Filters sheet.
- Open rows show target and stop; closed rows show entry → exit, net PnL and R multiple.
- Edit and delete actions sit beside rows. Delete asks for confirmation and keeps the sheet open with an error if deletion fails.

## Auto-close

- The auto-close toggle is available only for an open crypto trade with a symbol mapping and at least one target or stop. Otherwise it is disabled with a visible reason and saved off. New trades default from Preferences **Include auto-close for new trades**.
- A close needs a fresh live price and exactly one level hit. It closes at the exact target or stop as the exit price, records the close time, adds the `auto-closed` tag (shown as `#auto-closed`) and appends a localized note naming the symbol, level, reason, market price and time, for example `Auto-closed SOLUSDT at 150 (Target hit) with market price 150.2 on …`.
- If both target and stop are crossed in one refresh, the trade stays open and an [Alerts](/documentation/alerts) gap review lets you choose target or stop. A stale price closes nothing and creates a stale review in Alerts. A changed or missing trade, or invalid geometry for auto-close, creates a conflict review in Alerts.
- Closed trades remain fully editable: change exit price, close date or note. The `auto-closed` tag and note are a record, not a lock.

## Formulas

Here `entry`, `exit`, `size`, `leverage`, `fees` (total absolute cost), `stop` and `target` are trade fields, `openedAt` and `closedAt` are the trade timestamps, and `includeFees` is the Preferences **Include fees in risk** setting.

$$
margin = \frac{entry \times size}{leverage}
$$

$$
grossPnl = (exit - entry) \times size \times \begin{cases} 1 & \text{long} \\ -1 & \text{short} \end{cases}
$$

$$
netPnl = grossPnl - fees
$$

$$
returnPercent = \frac{netPnl}{margin} \times 100
$$

$$
riskAmount = |entry - stop| \times size + \begin{cases} fees & \text{when Include fees in risk is on} \\ 0 & \text{otherwise} \end{cases}
$$

$$
rMultiple = \frac{netPnl}{riskAmount}
$$

$$
plannedRiskReward = \frac{|target - entry|}{|entry - stop|}
$$

$$
durationMs = \max(0, closedAt - openedAt)
$$

Stats analyze closed trades only: wins have net PnL greater than 0, losses have net PnL less than 0 and break-even trades have net PnL equal to 0. The equity curve is cumulative net PnL ordered by close time.

$$
winRatePercent = \frac{wins}{closed} \times 100
$$

$$
grossProfit = \sum_{netPnl > 0} netPnl
$$

$$
grossLoss = \left| \sum_{netPnl < 0} netPnl \right|
$$

$$
profitFactor = \frac{grossProfit}{grossLoss}
$$

$$
averageWin = \frac{grossProfit}{wins}
$$

$$
averageLoss = \frac{\sum_{netPnl < 0} netPnl}{losses}
$$

$$
averageR = \frac{1}{n} \sum rMultiple
$$

$$
bestTrade = \max(netPnl), \quad worstTrade = \min(netPnl)
$$

$$
equity_i = equity_{i-1} + netPnl_i
$$

| Symbol                     | Meaning                                      |
| -------------------------- | -------------------------------------------- |
| `entry`, `exit`            | Trade entry and exit prices                  |
| `size`, `leverage`, `fees` | Trade size, leverage and total absolute fees |
| `stop`, `target`           | Optional stop and target prices              |
| `openedAt`, `closedAt`     | Trade open and close timestamps              |
| `includeFees`              | Whether Include fees in risk is on           |
| `closed`, `wins`, `losses` | Counts of closed trades, wins and losses     |
| `netPnl`, `rMultiple`      | Per-trade net PnL and R multiple             |

**Include fees in risk** changes only the R-risk denominator and open risk; it does not change net PnL or the display currency. Profit factor is none when there are no losses. Average R is the mean R multiple over closed trades that have one.

## Worked example

These trades use **Include fees in risk** on.

- **Trade A (long):** entry 100, exit 108, size 10, leverage 5, fees 12, stop 96, target 110. Margin is 200, gross PnL +80, net PnL +68, return +34%, risk 52, R multiple 1.3077 (shown as **1.31**) and planned R/R 2.5. With **Include fees in risk** off, risk is 40 and R multiple is **1.7**.
- **Trade B (short):** entry 100, exit 104, size 5, leverage 2, fees 5, stop 104, target 90. Margin is 250, gross PnL −20, net PnL −25, return −10%, risk 25, R multiple −1 and planned R/R 2.5.
- **Trade C (long break-even):** entry 50, exit 50, size 2, leverage 1, fees 0, stop 48, target 60. Margin is 100, gross PnL 0, net PnL 0, return 0%, risk 4, R multiple 0 and planned R/R 5.

Closed-trade Stats for the three trades: 3 closed, 1 win, 1 loss, 1 break-even; net PnL **+43**; gross profit **68**; gross loss **25**; profit factor **2.72**; win rate **33.3%**; average win 68; average loss −25; average R **0.1026** (shown as **0.1**); best trade 68; worst trade −25. Journal Stats does not show expectancy; the [Position Calculator](/documentation/position-calculator) shows expectancy.

## Stats

- Stats always analyzes closed trades. The equity curve leads the page, with net PnL, closed/open counts and the first and last trade.
- The metric strip shows win rate with the `W · L · BE` breakdown, profit factor, average R, average win/loss and best/worst trade over closed trades.
- Time range offers 7D, 30D, 90D, YTD and All. The bounded windows are inclusive calendar windows ending today: 7D is today plus the previous 6 days, 30D is 30 days, 90D is 90 days, and YTD starts on January 1; bounded windows exclude future dates. All has no end bound.
- Time range stays below the filter row on Stats and also appears in the filter sheet. The metric strip and charts follow the active filters including the range; see [Filtering & Stats](/documentation/filtering-and-stats).
- The per-trade PnL chart shows a `Trade 1–N` range label.
