# Markets & Symbols

## The nine markets

Every trade and holding carries one of nine markets:

- **Crypto** — supports automatic live prices.
- **Forex**
- **Stocks**
- **Futures**
- **Commodities**
- **Indices**
- **Bonds**
- **Options**
- **Unspecified** — a real choice for records without a recorded market, and the default for new records.

Market is shared across [Journal](/documentation/journal), [Portfolio](/documentation/portfolio) and the Filters sheets. New records prefill the default market from Preferences; Market is one filter in the Filters sheet and resets when you leave the page.

## Symbol mapping

- The market symbol picker resolves Binance and CoinGecko candidates for a symbol. Ambiguous symbols require an explicit pick; unambiguous symbols still show the picker so you can confirm or change the mapping.
- Mapping remains editable. Choosing a mapped symbol while the market is Unspecified records it as Crypto and turns automatic pricing on for holdings.
- Automatic mapping resolves missing crypto mappings when possible. An explicit choice always wins, and you can choose the provider mapping.

## Price sources

- Only crypto gets automatic prices. All other markets — Forex, Stocks, Futures, Commodities, Indices, Bonds and Options — stay manual.
- Providers are public APIs requested only while fetching prices. Auto tries Binance first, then CoinGecko. A pinned provider shows its error instead of silently switching. There is no cross-app sync.

## Related guides

See [Journal](/documentation/journal), [Portfolio](/documentation/portfolio) and [Alerts](/documentation/alerts) for how symbols, prices and rules behave.
