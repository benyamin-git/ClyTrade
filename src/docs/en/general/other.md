# Other

## Using these terms in ClyTrade

- ClyTrade uses the bold terms from [Trading Concepts & Terminology](/documentation/trading-concepts-and-terminology) throughout the app. The other names are listed so you can recognize the idea when coming from another platform.
- Open positions are not included in closed performance statistics. Journal Stats always analyzes closed trades, while Portfolio reports unrealized PnL separately from realized results.
- Funding and slippage are not modeled as separate inputs. Include funding in Fees if you want it reflected in results, and remember that fills are assumed exact at the quoted or level price.
- Formulas and worked examples live in the [Calculations](/documentation/calculations), [Journal](/documentation/journal) and [Portfolio](/documentation/portfolio) guides.

## Calculations direction and fallbacks

- Direction is inferred from the stop: below entry means long, above entry means short. Without a stop, the target decides: above entry means long, below entry means short. Levels on the wrong side produce no distance or reward for that side.
- A blank Risk falls back in order: account size × Preferences risk per trade, then one-eighth Kelly from win rate and expected RR. Without a positive account size, account-based results and "% of account" hints stay hidden, while a typed currency risk still sizes the position.
- A blank Fee is treated as unknown: fee-dependent size, margin, RR, PnL, break-even win rate, expectancy and recommended risk stay hidden, while levels, leverage and liquidation still calculate.
- Recommended risk is one-eighth Kelly. It is shown in Edge, and when Risk is blank and no account risk percent is set it also sizes the position. **Include fees in risk** in Preferences affects the Journal R metric, not this calculator; the calculator always includes both per-side fees in its R denominator once a fee is entered.
- A manual leverage above the calculated maximum is accepted and shows a warning when liquidation would occur before the stop.

## Markets and symbols

Every trade and holding has one of nine markets: **Crypto**, **Forex**, **Stocks**, **Futures**, **Commodities**, **Indices**, **Bonds**, **Options** and **Unspecified**. Unspecified is the default for new records; Preferences can prefill another default. Market is shared across [Journal](/documentation/journal), [Portfolio](/documentation/portfolio), [Alerts](/documentation/alerts) and the Filters sheet.

- Only **Crypto** gets live prices; all other markets stay static at average cost. **Auto** tries Binance then CoinGecko, and a pinned provider shows its error instead of switching silently.
- The symbol picker resolves Binance and CoinGecko candidates. Ambiguous symbols need an explicit pick; unambiguous ones still show the picker so you can confirm or change the mapping. Automatic mapping fills missing crypto mappings unless you choose a mapping or select **None** (leave **Select a symbol** empty). Choosing **None** is remembered until you choose a mapping or the symbol or market changes.
- Choosing a mapped symbol while Market is Unspecified records Crypto and turns live pricing on for holdings.

## Filtering and stats

Every Journal and Portfolio list and stats view has one **Filters** button with an active-group count. Changes apply live; **Done** only closes the sheet, and **Clear all** clears the page filters and resets Stats to its default time range. Filters are page-local and reset on navigation. Sections start collapsed, with active sections auto-opening the first time the sheet opens.

- Journal filters: search, market, direction, status (not in Stats), tags, strategy, dates, price & size, performance (duration in days), outcome and presence; Stats adds time range. Portfolio has search, market, price & size, performance, outcome and presence.
- Sections combine with AND; values inside one section combine with OR. Outcome is single-select, and numeric Min/Max ends are unbounded when blank. Duration takes decimal days (`0.5` = 12 hours). Journal search matches symbol, strategy, notes and tags; Portfolio matches symbol, name and notes. Presence offers **Any**, **Has** and **Missing**.
- Journal Overview keeps **All / Open / Closed** inline and shared with the sheet; its snapshot always covers all trades. Stats keeps its time range inline and in the sheet, always analyzes closed trades, and applies filters and time range to metrics, charts and equity curve. Portfolio applies filters to holdings, totals, map and allocation.
- Time ranges: **7D** is today plus 6 days, **30D**, **90D**, **YTD** starts January 1, and **All** is unbounded. Bounded windows end today and exclude future dates.

## Display formatting

**Simplified numbers** (Preferences → Display) is on by default: displayed prices, amounts and position sizes use up to four significant digits with no unnecessary cents or trailing zeros. Stored values, inputs and calculations keep full precision. Turning it off restores detailed formatting. Sorting and search filters use stored values, not rounded display text.
