# Portfolio

## What it records

The Portfolio tracks spot holdings. **Add asset** stores Symbol, Market (one of the nine markets; see [Other](/documentation/other)), Name, Quantity > 0, Average cost (required, ≥ 0), Notes, symbol mapping and Live pricing. Holdings sort by effective value, largest first by default; the header sort sheet also offers Unrealized PnL, PnL %, Quantity, Average cost, Current price and Symbol in ascending or descending order, with missing values last. A static holding's 0 PnL is a value and sorts as zero; fields it does not have (such as Current price for static holdings) sort last. Sorting applies after filters, resets when the page unmounts and does not change totals, Stats or allocation order. Edit and delete sit beside rows; delete asks for confirmation and keeps the sheet open with an error if deletion fails.

## Live and static pricing

- Live pricing defaults on for new **Crypto** holdings and off for other markets. The Live pricing toggle is shown only for Crypto holdings and can be changed any time; other markets stay static and hide it. Sample holdings follow the same rules: mapped crypto samples use live pricing and one static crypto sample keeps live pricing off.
- Choosing a mapped symbol while Market is Unspecified records Crypto and turns live pricing on. Only Crypto has live prices.
- A fresh live quote becomes the effective price. A stale quote is not written into the holding: the row shows a stale marker, and totals use the stored live price when present, otherwise average cost.
- With live pricing off, a holding is valued at cost (its average cost), so its PnL is 0 and totals remain honest. There is no manual current-price field. The price section of each holding card shows the current price and its move from average cost.
- Overview and Stats show a compact live-price status with **Refresh prices** when live-priced crypto holdings exist, and an error indicator only when the last refresh fails. Static-only portfolios show a no-live-priced-holdings state without a Refresh action.

## Views and stats

- The summary shows total value, unrealized PnL and return, total cost and asset count.
- Portfolio Stats shows a **Portfolio map** that sizes assets by value and colors them by unrealized PnL; its screen-reader table lists value, share and unrealized PnL by asset.
- **Allocation** lists holdings largest value first with share, value and PnL per asset; the bar, legend and holding dots color assets by allocation rank, largest first, and colors repeat after six assets. Portfolio Overview also shows the allocation bar and share legend.
- All stats and views follow the page filters; see [Other](/documentation/other).

## Formulas

Here `quantity`, `averageCost` and optional `currentPrice` are the holding fields; `currentPrice` is the live-tracked price and is absent when live pricing is off; `price` is the effective price.

$$
\begin{gathered}
price = \\
\begin{cases} currentPrice & \text{when a current price is present} \\ averageCost & \text{otherwise} \end{cases}
\end{gathered}
$$

$$
cost = quantity \times averageCost
$$

$$
value = quantity \times price
$$

$$
pnl = value - cost
$$

$$
pnlPercent = \begin{cases} \frac{pnl}{cost} \times 100 & \text{when } cost \ne 0 \\ \text{none} & \text{otherwise} \end{cases}
$$

$$
totalsCost = \sum_i cost_i, \quad totalsValue = \sum_i value_i
$$

$$
totalsPnl = totalsValue - totalsCost
$$

$$
\begin{gathered}
totalsPnlPercent = \\
\begin{cases} \frac{totalsPnl}{totalsCost} \times 100 & \text{when } totalsCost \ne 0 \\ \text{none} & \text{otherwise} \end{cases}
\end{gathered}
$$

$$
sharePercent_i = \frac{value_i}{\sum_j value_j} \times 100 \quad \text{for } value_i > 0
$$

| Symbol                                                       | Meaning                                                |
| ------------------------------------------------------------ | ------------------------------------------------------ |
| `quantity`, `averageCost`, `currentPrice`                    | Holding quantity, average cost and optional live price |
| `price`                                                      | Effective price                                        |
| `cost`, `value`, `pnl`, `pnlPercent`                         | Per-asset metrics                                      |
| `totalsCost`, `totalsValue`, `totalsPnl`, `totalsPnlPercent` | Portfolio totals                                       |
| `sharePercent`                                               | Asset share of total value                             |

Assets with non-positive value are skipped in allocation. Shares may not total exactly 100% because of rounding.

## Worked example

- **BTC:** 0.5 at average cost 60,000 with live price 70,000 → cost 30,000, value 35,000, PnL +5,000 (**+16.67%**), share **89.74%**.
- **ETH:** 2 at average cost 2,000 with live price 1,500 → cost 4,000, value 3,000, PnL −1,000 (**−25.00%**), share **7.69%**.
- **SOL:** 10 at average cost 100 with live pricing off → valued at cost: cost 1,000, value 1,000, PnL 0 (**0.00%**), share **2.56%**.
- **Totals:** cost 35,000, value **39,000**, PnL +4,000 (**+11.43%**), 3 assets.
