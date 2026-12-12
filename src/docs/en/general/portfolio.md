# Portfolio

## What it is for

The portfolio tracks spot holdings: what you own, what you paid, what it is
worth now, and how the allocation is distributed.

## Overview

- The header summarizes the filtered portfolio: total value with the asset count,
  unrealized PnL with return, and total cost. The allocation bar and legend at
  the foot of the same card show the same holdings largest first.
- **Add asset** records a symbol, quantity, average cost and optional current
  price.
- Crypto holdings can track a live price; see **Automatic prices** below.
- Value, unrealized PnL and allocation are derived per row.
- Holdings are ordered by value, largest first; invalid or unpriced records fall
  to the bottom. Each row carries its allocation color, so the list and the bar
  share one visual order.
- On a phone, tap a row to edit it; the delete action stays beside the row. On a
  desktop the row also shows an edit button. Assets valued at cost are marked
  **At cost**, and manual prices show **Manual** with no live timestamp.

## Automatic prices

- The asset form has an **Automatic price** toggle. It is on for new assets
  while the market is Crypto or Unspecified, and off for the other markets;
  each asset can be changed at any time.
- The **Market symbol** picker also appears while the market is Unspecified.
  Choosing a symbol records its market as Crypto and turns automatic pricing
  on, so the symbol can drive the market instead of the other way round.
- While it is on, the Portfolio writes the latest shared market price into
  Current price. The list refreshes at most every 5 minutes, and an open asset
  form at most every 30 seconds.
- A price older than 15 minutes is never written. The row still shows the last
  update time, with a **Stale** badge, so an old quote is visible instead of
  silently becoming your valuation.
- Turn the toggle off before typing a price by hand, so the next refresh does
  not overwrite it. An empty price means the holding is valued at cost, and
  totals stay honest rather than guessing.
- Only crypto is covered. Forex, stocks and the other markets stay manual.

## Stats

- Total value, total cost and unrealized PnL across all filtered holdings.
- The **Portfolio map** sizes each asset by value and colors it by unrealized
  PnL, so the largest positions and the winners and losers stand out together.
  Small cells are unlabeled on the map; the same data is in its screen-reader
  table.
- The **Allocation** card repeats the value order as a bar and a legend with each
  asset's share, value and PnL, followed by the total. The bar and the legend
  share one color per asset.
- Assets without a current price are valued at cost, so totals stay honest instead
  of guessing. Turn on automatic pricing or enter a price in the overview to see
  unrealized PnL.

## Filtering

- A **Filters** button above the list (or the charts on Stats) opens the sheet,
  which holds search, markets, quantity, average cost, current price, value,
  PnL, PnL %, outcome and presence (has price / notes) conditions. Changes apply
  live.
- The button shows a badge with the number of active groups; the sheet's section
  headers show where those groups are. Sections start collapsed and a section
  with an active filter opens on first view.
- Filters are per page and are dropped when you leave the tab. Totals and the
  allocation and PnL charts follow the filtered set.
- See **Filtering** under Features for how conditions combine, the Min/Max number
  ranges and the filtered-empty state.

## Why it works this way

- **Allocation is the first question.** On an overview the first thing most
  people want is "where is my money?", not a long list. The value/PnL/cost hero
  and the bar answer that before the holdings list, without hiding the exact
  rows underneath.
- **The map shows two questions at once.** Size answers "how much is here?" and
  color answers "is it working?". The allocation card still gives the exact
  share, value and PnL, so a quick visual never replaces the numbers.
- **Automatic pricing is per-asset and bounded.** A local-first app should not
  silently depend on a price API to show you your own data. Per-asset control, a
  5-minute cache and a 15-minute stale guard keep the portfolio honest and the
  provider budget intact.
- **Manual prices still work.** Turn automatic pricing off and type the price;
  nothing forces a network call for a holding you prefer to value yourself.
- **Average cost, not lots.** For a long-term spot portfolio, a single blended
  cost basis is easier to maintain and good enough for decisions.
- **Futures belong in the Journal.** Mixing leveraged positions into a spot
  allocation distorts both views.
