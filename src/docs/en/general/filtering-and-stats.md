# Filtering & Stats

## Shared filter pattern

Every Journal and Portfolio list and stats view narrows through one compact **Filters** button above its list or charts. A badge shows the number of active filter groups. The button opens one sheet. Journal offers search, markets, direction, status (not in Stats), tags, strategies, dates, price & size, performance, outcome and presence; duration (in days) is a field inside Performance, and Journal Stats adds a time range section. Portfolio offers search, markets, price & size, performance, outcome and presence.

- Sections start collapsed. The first time the sheet opens, sections with an active filter open automatically; after that your manual toggles are respected.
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
| Performance                                | Fees, net PnL, R multiple, days | Value, PnL, PnL %                     |
| Outcome                                    | Wins, Losses, Break-even        | Gains, Losses, Break-even             |
| Presence                                   | Has stop, target, notes, tags   | Has price, notes                      |
| Time range                                 | Stats only, inline and in sheet | —                                     |

- **Journal Overview:** the list follows the sheet filters and status; the snapshot does not follow any filter.
- **Journal Stats:** the metric strip, charts and equity curve follow the sheet filters and time range, and always analyze closed trades.
- **Portfolio:** holdings, totals, map and allocation follow the sheet filters.

## Time ranges

Stats time ranges: **7D** is today plus the previous 6 days, **30D** is 30 days, **90D** is 90 days, **YTD** starts on January 1, and **All** has no start or end. The bounded windows end today and exclude future dates; All has no end bound.

## Related guides

See [Journal](/documentation/journal) and [Portfolio](/documentation/portfolio) for the data those filters narrow, and [Trading Concepts & Terminology](/documentation/trading-concepts-and-terminology) for definitions.
