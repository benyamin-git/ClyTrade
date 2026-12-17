# Trading Concepts & Terminology

Trading styles use different words for the same idea. The tables below map common terms across futures, spot and general trading to the terms ClyTrade uses and show where each appears.

## Trades and positions

| Concept                                   | Also called                              | ClyTrade term  | Where to see it                                                    |
| ----------------------------------------- | ---------------------------------------- | -------------- | ------------------------------------------------------------------ |
| Trade / position (futures and perpetuals) | position, fill, lot                      | Trade          | [Journal](/documentation/journal)                                  |
| Holding (spot)                            | coin, token, bag                         | Holding        | [Portfolio](/documentation/portfolio)                              |
| Direction                                 | long, buy, bullish; short, sell, bearish | Long / Short   | Journal, [Position Calculator](/documentation/position-calculator) |
| Entry price                               | fill price, open price                   | Entry price    | Journal, Position Calculator                                       |
| Exit price                                | close price, closing fill                | Exit price     | Journal                                                            |
| Stop                                      | stop-loss, SL                            | Stop price     | Journal, [Alerts](/documentation/alerts), Position Calculator      |
| Target                                    | take-profit, TP, profit target           | Target price   | Journal, Alerts, Position Calculator                               |
| Size                                      | quantity, qty, contracts                 | Size           | Journal                                                            |
| Notional                                  | exposure, position value                 | Notional       | Position Calculator                                                |
| Holding period                            | duration, time in trade                  | Holding period | Journal                                                            |

## Leverage, risk and costs

| Concept                      | Also called                                 | ClyTrade term                                                     | Where to see it                  |
| ---------------------------- | ------------------------------------------- | ----------------------------------------------------------------- | -------------------------------- |
| Leverage                     | multiplier, gearing                         | Leverage                                                          | Journal, Position Calculator     |
| Margin                       | collateral, initial margin, isolated margin | Margin                                                            | Position Calculator              |
| Maintenance margin           | maintenance requirement, maintenance rate   | Maintenance margin                                                | Position Calculator              |
| Liquidation                  | liq, forced close, margin call              | Liquidation                                                       | Position Calculator              |
| Fees                         | commission, trading fee, taker/maker fee    | Fees (trade total), Fee per side (calculator)                     | Journal, Position Calculator     |
| Funding                      | funding rate, swap                          | Not a separate field; include it in Fees if you want it reflected | Journal                          |
| Slippage and fills           | slippage, fill, partial fill                | Not modeled; fills are assumed exact at the quoted or level price | Journal, Position Calculator     |
| Risk per trade / risk amount | risk, 1R, risk amount                       | Risk                                                              | Position Calculator, Preferences |
| R/R                          | reward-to-risk, risk-reward ratio, RR       | R/R                                                               | Position Calculator, Journal     |
| R multiple                   | R, R-value, R-multiple                      | R multiple                                                        | Journal                          |
| Open risk                    | total open risk, risk if all stops hit      | Open risk                                                         | Journal Overview                 |

## Results and performance

| Concept                      | Also called                                                                 | ClyTrade term                                               | Where to see it                    |
| ---------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------- |
| PnL (realized vs unrealized) | realized P&L, closed profit/loss; unrealized P&L, paper P&L, mark-to-market | Net PnL (realized, Journal); Unrealized PnL (Portfolio)     | Journal, Portfolio                 |
| Cost basis / average cost    | average entry, cost, break-even price                                       | Average cost                                                | Portfolio                          |
| Allocation                   | weight, portfolio share                                                     | Allocation                                                  | Portfolio                          |
| Win rate                     | hit rate, success rate                                                      | Win rate                                                    | Journal Stats                      |
| Profit factor                | PF, gross win/loss ratio                                                    | Profit factor                                               | Journal Stats                      |
| Average R vs expectancy      | average R, expectancy, expected value, edge                                 | Average R (Journal Stats), Expectancy (Position Calculator) | Journal Stats, Position Calculator |

## Using these terms in ClyTrade

- ClyTrade uses the terms in the last two columns throughout the app. Synonyms are listed so you can recognize the idea when coming from another platform.
- Open positions are not included in closed performance statistics. Journal Stats always analyzes closed trades, while Portfolio reports unrealized PnL separately from realized results.
- Funding and slippage are not modeled as separate inputs. Include funding in Fees if you want it reflected in results, and remember that fills are assumed exact at the quoted or level price.
- Formulas and worked examples live in the [Position Calculator](/documentation/position-calculator), [Journal](/documentation/journal), [Portfolio](/documentation/portfolio) and [Alerts](/documentation/alerts) guides.
