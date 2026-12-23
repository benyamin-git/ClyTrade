# Calculations

## What it does

The calculator calculates position size, margin, RR, net PnL, break-even win rate, expectancy and liquidation based on your inputs. Results update as you type; inputs survive tab navigation and reset on full reload. **Clear** restores the Preferences fee and maintenance margin defaults and leaves Risk blank.

## Inputs

- **Risk** — optional currency amount. Blank falls back to account risk percent from Preferences × account size, then one-eighth Kelly when win rate and RR are available.
- **Entry price** — required, greater than 0.
- **Target price** — optional; must be on the correct side of entry for the inferred direction.
- **Stop price** — optional; must be on the correct side of entry for the inferred direction.
- **Fee per side %** — 0–100 inclusive; values above 100 show no results. Blank hides fee-dependent results with a hint; levels, leverage and liquidation still show.
- **Leverage** — blank uses the calculated maximum. A manual value wins and warns if liquidation would come before the stop.
- **Maintenance margin %** — 0–100, prefilled from Preferences.
- **Win rate %** — 0–100, optional; used for Kelly and expectancy.

Account size and risk per trade come from **Preferences**. The currency shown is display-only.

## Results

- **RR** — net reward per unit divided by loss per unit; stays blank when fees exceed the target reward.
- **Required margin** — notional divided by the leverage used, with its percentage of account when account size is set.
- **Notional** — position value (unit size × entry price).
- **Unit size** — risk amount divided by loss per unit.
- **Stop distance / Target distance** — price distance from entry and its percentage of entry.
- **Liquidation distance / Liquidation price** — isolated-margin estimate from leverage and maintenance margin.
- **Net PnL** — profit at target after fees.
- **Break-even win rate** — win rate needed to break even at the current RR; stays blank when RR is unavailable.
- **Expectancy** — expected result in R at the entered win rate and RR; stays blank when RR is unavailable.
- **Recommended risk** — one-eighth Kelly as a percent of account.
- **Maximum leverage** — highest multiple of 5 that keeps 20% beyond the stop, with a minimum of 1×, shown as the Leverage placeholder when blank.

## Formulas

Here `entry`, `target` and `stop` are input prices, `account` is account size, `fee%` (fee per side), `mm%` (maintenance margin), `risk%` (risk per trade) and `win%` (win rate) are percentages rather than fractions, `fee` is the fee rate as a fraction, and direction is the inferred long or short side. `recRisk%` is recommended risk, `liqD%` and `liqD` are liquidation distance as a percent and in price, `beWin%` is break-even win rate and `expR` is expectancy in R.

$$
fee = \frac{fee\%}{100}
$$

$$
stopD = \begin{cases} entry - stop & \text{long} \\ stop - entry & \text{short} \end{cases}
$$

$$
stopD\% = 100 \times \frac{stopD}{entry}
$$

$$
targetD = \begin{cases} target - entry & \text{long} \\ entry - target & \text{short} \end{cases}
$$

$$
targetD\% = 100 \times \frac{targetD}{entry}
$$

$$
loss = stopD + (entry + stop) \times fee
$$

$$
reward = targetD - (entry + target) \times fee
$$

$$
rr = \frac{reward}{loss}
$$

$$
win = \frac{win\%}{100}
$$

$$
kelly = win - \frac{1 - win}{rr}
$$

$$
recRisk\% = \frac{\max(0, kelly)}{8} \times 100
$$

$$
riskAmt = \begin{cases}
risk & \text{typed} \\
account \times \frac{risk\%}{100} & \text{if set} \\
account \times \frac{recRisk\%}{100} & \text{if Kelly}
\end{cases}
$$

$$
units = \frac{riskAmt}{loss}
$$

$$
notional = units \times entry
$$

$$
safeLev = \frac{100}{stopD\% \times 1.2 + mm\%}
$$

$$
maxLev = \begin{cases}
\max\left(1, \left\lfloor safeLev / 5 \right\rfloor \times 5\right) & safeLev \ge 1 \\
\text{none} & \text{otherwise}
\end{cases}
$$

$$
lev = \begin{cases}
leverage & \text{if typed} \\
maxLev & \text{otherwise}
\end{cases}
$$

$$
margin = \frac{notional}{lev}
$$

$$
margin\% = 100 \times \frac{margin}{account}
$$

$$
pnl = units \times reward
$$

$$
liqD\% = \frac{100}{lev} - mm\%
$$

$$
liqD = entry \times \frac{liqD\%}{100}
$$

$$
liqPrice = \begin{cases}
entry \times (1 - liqD\% / 100) & \text{long} \\
entry \times (1 + liqD\% / 100) & \text{short}
\end{cases}
$$

$$
liqFirst = liqD\% \le stopD\%
$$

$$
beWin\% = \frac{100}{1 + rr}
$$

$$
expR = win \times rr - (1 - win)
$$

## Assumptions

- Fees are charged on notional at entry and on the exit.
- Stops and targets are assumed to fill at their exact prices — no slippage and no funding.
- Liquidation is an isolated-margin estimate with the full position margin posted and no added collateral. Exchange formulas differ slightly, so treat it as a planning estimate.
- The maximum leverage keeps a 20% cushion beyond the stop distance and rounds down to the highest multiple of 5, with a minimum of 1×. A manual leverage above it triggers the warning when liquidation comes before the stop.
- Distances and percentages are measured against the entry price.
- Results that need missing inputs stay blank. Wrong-side stop or target levels produce no distance or reward for that side.
- Risk fallbacks and "% of account" results need a positive account size; a typed currency risk still works without one.
- Recommended risk assumes the win rate and RR are stable estimates; Kelly is sensitive to both.

## Worked example

Account size is \$10,000 with no Preferences risk per trade set. Enter Risk \$500, Entry price \$100, Target price \$110, Stop price \$95, Fee per side 0.1%, leave Leverage blank, and set Maintenance margin 0.5% and Win rate 50%. Worked-example amounts are shown at full precision; the default **Simplified numbers** display setting rounds displayed amounts and prices to up to four significant digits.

- Direction is **long**; stop distance is \$5 (5%) and target distance is \$10 (10%).
- Loss per unit is `5 + (100 + 95) × 0.001 = 5.195` and net reward per unit is `10 − (100 + 110) × 0.001 = 9.79`, so RR is **1.8845**, shown as **1.88RR**.
- Kelly is `0.5 − 0.5 / 1.8845 = 0.2347`; recommended risk is **2.9335%** (**\$293.35**). Because Risk was typed as \$500, the calculator keeps **\$500** as the risk amount.
- Unit size is `500 / 5.195 = 96.2464` and notional is **\$9,624.64**.
- Maximum leverage is `100 / (5 × 1.2 + 0.5) = 15.38`, rounded down to **15×**.
- Required margin is `9,624.64 / 15 = 641.64`, so **\$641.64** (**6.42%** of account).
- Net PnL at target is **\$942.25**.
- Liquidation distance is **6.1667%** (\$6.17), giving a **\$93.83** liquidation price. Because 6.1667% is wider than the 5% stop distance, liquidation does not happen before the stop.
- Break-even win rate is **34.67%** and expectancy is **0.44R**.
- Typing **20×** leverage instead gives a 4.5% liquidation distance, before the 5% stop, so the warning triggers.
