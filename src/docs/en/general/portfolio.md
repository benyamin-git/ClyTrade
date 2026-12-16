# Portfolio

## What it is for

The portfolio tracks spot holdings: quantity, blended average cost, current price, value, unrealized PnL and allocation.

## Overview

- The header summarizes the filtered portfolio: total value and asset count, unrealized PnL and return, and total cost. The allocation bar and legend use the same largest-first order.
- **Add asset** records symbol, quantity, average cost and optional current price. Quantity must be greater than zero; invalid quantities are rejected inline. Average cost and manual prices must be finite and non-negative (average cost greater than zero when required by the form).
- Holdings are ordered by effective value, largest first; invalid or unpriced records fall to the bottom. Each row carries its stable allocation color.
- Tap a row to edit on mobile; edit and delete actions remain beside rows. Delete asks for confirmation and keeps the sheet open with an error if deletion fails.

## Effective price and staleness

- The **Automatic price** toggle is on by default for new crypto holdings while the market is Crypto or Unspecified, and off for other markets. Each asset can be changed at any time.
- Choosing a market symbol while the market is Unspecified records the market as Crypto and enables automatic pricing. The mapping picker remains editable.
- Automatic pricing writes the latest shared quote into the holding only when it is fresh; manual prices are never overwritten while automatic pricing is off.
- The **effective price** is the automatic quote when fresh, otherwise the stored manual/current price. A quote older than 15 minutes is not written and the row shows **Stale** with its last update time; totals fall back to cost or the last stored price rather than pretending an old quote is live.
- Without a price, a holding is valued at cost and totals stay honest. Only crypto has automatic prices; forex, stocks, futures, commodities, indices, bonds and options stay manual.

## Stats

- Total value, total cost and unrealized PnL across filtered holdings.
- The **Portfolio map** sizes assets by value and colors by unrealized PnL; small cells are unlabeled and the same data is available in the screen-reader table.
- The **Allocation** card repeats value order as a bar and legend with each asset's share, value and PnL, plus the total. The bar and legend share one color per asset.

## Filtering and why it works this way

A **Filters** button opens the sheet with search, markets, quantity, average cost, current price, value, PnL, PnL %, outcome and presence (has price/notes). Changes apply live, active groups show a badge and open once, and filters reset when leaving the page. Stats totals and charts follow filters.

- Allocation answers "where is my money?" before the holdings list; the map shows size and performance together while exact numbers remain below.
- Automatic pricing is per-asset and bounded: a 5-minute cache and 15-minute stale guard keep valuations honest and provider budgets intact; manual prices always work.
- A single blended average cost is easier to maintain than lots for long-term spot holdings. Futures belong in Journal so leverage does not distort spot allocation.
