# Filtering & Stats

## Shared filter pattern

Every Journal and Portfolio list and stats view narrows through one compact **Filters** button above its list or charts. A badge shows the number of active filter groups. The button opens one sheet with the sections: search, markets, direction, status, tags, strategies, dates, price & size, duration, performance, outcome, presence and the Stats time range.

- Sections start collapsed. A section containing an active filter opens automatically the first time the page is open, then respects your manual toggles.
- Changes apply live; **Done** only closes the sheet.
- **Clear all** clears every filter on the page, and in Stats it restores the default time range.
- Filters are page-local and reset when you leave the page. A filtered empty state differs from truly empty data and offers Clear all or another relevant action.

## Inline exceptions

- Journal Overview keeps **All / Open / Closed** below the filter row. It narrows only the trade list and shares its status value with the sheet. The Overview snapshot always describes all trades as the unfiltered baseline.
- Journal Stats keeps its time range below the filter row and also shows it in the sheet. Stats always analyzes closed trades.

## How conditions combine

- Different sections combine with AND; multiple values inside one section combine with OR.
- Outcome is single-select: **Wins**, **Losses** or **Break-even**. Leaving it blank means all outcomes, and tapping the active choice clears it.
- Numeric filters use Min/Max ranges. A blank end is unbounded; an unusable range disables the inputs with a hint.
- Duration is entered in **days** with decimals allowed; `0.5` means 12 hours.
- Search matches symbol, strategy, notes and tags in Journal, and symbol, name and notes in Portfolio.
- Presence filters offer **Any**, **Has** and **Missing** for stop, target, notes, tags and price.

## What follows filters

| Filter area                                | Journal                         | Portfolio                             |
| ------------------------------------------ | ------------------------------- | ------------------------------------- |
| Search                                     | Symbol, strategy, notes, tags   | Symbol, name, notes                   |
| Markets                                    | Yes                             | Yes                                   |
| Direction, Status, Tags, Strategies, Dates | Yes; Stats omits Status         | —                                     |
| Price & size                               | Entry, exit, size, leverage     | Quantity, average cost, current price |
| Duration                                   | Days                            | —                                     |
| Performance                                | Fees, net PnL, R multiple       | Value, PnL, PnL %                     |
| Outcome                                    | Wins, Losses, Break-even        | Gains, Losses, Break-even             |
| Presence                                   | Has stop, target, notes, tags   | Has price, notes                      |
| Time range                                 | Stats only, inline and in sheet | —                                     |

- **Journal Overview:** the list follows the sheet filters and status; the snapshot does not follow any filter.
- **Journal Stats:** the metric strip, charts and equity curve follow the sheet filters and time range, and always analyze closed trades.
- **Portfolio:** holdings, totals, map, allocation and the PnL chart follow the sheet filters.

## Time ranges

Stats time ranges are inclusive calendar windows ending today: **7D** is today plus the previous 6 days, **30D** is 30 days, **90D** is 90 days, **YTD** starts on January 1, and **All** has no start. Future dates are excluded.

## Related guides

See [Journal](/documentation/journal) and [Portfolio](/documentation/portfolio) for the data those filters narrow, and [Trading Concepts & Terminology](/documentation/trading-concepts-and-terminology) for definitions.
