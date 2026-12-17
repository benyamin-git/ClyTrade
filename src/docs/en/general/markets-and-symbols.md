# Markets

## What it is for

Every trade and holding carries one of nine markets: Crypto, Forex, Stocks, Futures, Commodities, Indices, Bonds or Options. Market is the shared filter axis across Journal and Portfolio.

## How it works

- New entries prefill the default market from Settings → Preferences. Market is one filter among many in the **Filters** sheet, starts on All markets and resets when leaving the page.
- Unspecified is a real choice for records without a recorded market; while selected, choosing a market symbol records it as Crypto and enables automatic pricing for assets.
- Trades and assets with a mapping can be auto-priced only in Crypto. The symbol picker always remains available for confirmation or override; ambiguous symbols require an explicit choice.
- Provider requests: Binance budget 60 requests / 1,200 weight per minute; CoinGecko 6 requests/minute keyless or 30/minute with a Demo key (2-second spacing). Scheduler state, in-flight deduplication and token buckets are **per tab**, not shared across tabs; the IndexedDB price cache is shared, so a fresh cached quote can still serve another tab. CoinGecko month usage stored in Dexie merges web and native counters, and the native snapshot enforces combined quota.
- Auto provider tries Binance first then CoinGecko with backoff for transient failures; a pinned provider shows its error instead of silently switching. Equivalent provider IDs fan out to all matching ref keys.
- Network errors and budget/rate-limit states are shown instead of an endless loading state; manual refresh uses a 60-second cooldown only after success.

## Why it works this way

A shared filter axis makes mixed books comparable without losing per-market analysis. Unspecified beats guessing a market and corrupting statistics. A fixed translated list avoids duplicate free-text buckets. Per-tab budgets are documented honestly rather than claiming cross-tab enforcement; see **Filtering** and **Alerts** for details.
