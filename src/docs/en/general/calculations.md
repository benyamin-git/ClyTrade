# Calculations

## What it does

The calculator calculates position size, margin, R/R, net PnL, break-even win rate, expectancy and liquidation based on your inputs. Results update as you type; inputs survive tab navigation and reset on full reload. **Clear** restores the Preferences fee and maintenance margin defaults and leaves Risk blank.

## Inputs

- **Risk** — optional currency amount. Blank falls back to account risk percent from Preferences × account size, then one-eighth Kelly when win rate and R/R are available.
- **Entry price** — required, greater than 0.
- **Target price** — optional; must be on the correct side of entry for the inferred direction.
- **Stop price** — optional; must be on the correct side of entry for the inferred direction.
- **Fee per side %** — 0–100 inclusive; values above 100 show no results. Blank hides fee-dependent results with a hint; levels, leverage and liquidation still show.
- **Leverage** — blank uses the calculated maximum. A manual value wins and warns if liquidation would come before the stop.
- **Maintenance margin %** — 0–100, prefilled from Preferences.
- **Win rate %** — 0–100, optional; used for Kelly and expectancy.

Account size and risk per trade come from **Preferences**. The currency shown is display-only.

## Results

- **R/R** — net reward per unit divided by loss per unit; stays blank when fees exceed the target reward.
- **Required margin** — notional divided by the leverage used, with its percentage of account when account size is set.
- **Notional** — position value (unit size × entry price).
- **Unit size** — risk amount divided by loss per unit.
- **Stop distance / Target distance** — price distance from entry and its percentage of entry.
- **Liquidation distance / Liquidation price** — isolated-margin estimate from leverage and maintenance margin.
- **Net PnL** — profit at target after fees.
- **Break-even win rate** — win rate needed to break even at the current R/R; stays blank when R/R is unavailable.
- **Expectancy** — expected result in R at the entered win rate and R/R; stays blank when R/R is unavailable.
- **Recommended risk** — one-eighth Kelly as a percent of account.
- **Maximum leverage** — highest multiple of 5 that keeps 20% beyond the stop, shown as the Leverage placeholder when blank.

## Formulas

Here `entry`, `target` and `stop` are input prices, `feePercent` and `maintenanceMarginPercent` are percentages rather than fractions, and direction is the inferred long or short side.

$$
feePerSide = \frac{feePercent}{100}
$$

$$
stopDistance = \begin{cases} entry - stop & \text{long} \\ stop - entry & \text{short} \end{cases}
$$

$$
stopDistancePercent = 100 \times \frac{stopDistance}{entry}
$$

$$
targetDistance = \begin{cases} target - entry & \text{long} \\ entry - target & \text{short} \end{cases}
$$

$$
targetDistancePercent = 100 \times \frac{targetDistance}{entry}
$$

$$
\begin{gathered}
lossPerUnit = stopDistance \\
+ (entry + stop) \times feePerSide
\end{gathered}
$$

$$
\begin{gathered}
netRewardPerUnit = targetDistance \\
- (entry + target) \times feePerSide
\end{gathered}
$$

$$
rr = \frac{netRewardPerUnit}{lossPerUnit}
$$

$$
winRate = \frac{winRatePercent}{100}
$$

$$
kellyFraction = winRate - \frac{1 - winRate}{rr}
$$

$$
\begin{gathered}
recommendedRiskPercent = \\
\frac{\max(0, kellyFraction)}{8} \times 100
\end{gathered}
$$

$$
\begin{gathered}
riskAmount = risk \quad \text{when Risk is typed} \\
accountSize \times \frac{riskPercent}{100} \\
\text{when risk per trade is set in Preferences} \\
accountSize \times \frac{recommendedRiskPercent}{100} \\
\text{otherwise, when Kelly is available}
\end{gathered}
$$

$$
unitSize = \frac{riskAmount}{lossPerUnit}
$$

$$
notional = unitSize \times entry
$$

$$
\begin{gathered}
maximumSafeLeverage = \\
\frac{100}{\begin{gathered} stopDistancePercent \times (1 + 0.2) \\ + maintenanceMarginPercent \end{gathered}}
\end{gathered}
$$

$$
\begin{gathered}
maximumLeverage = \max\bigg(1, \\
\left\lfloor \frac{maximumSafeLeverage}{5} \right\rfloor \times 5\bigg) \\
\text{when } maximumSafeLeverage \ge 1; \\
\text{otherwise none}
\end{gathered}
$$

$$
\begin{gathered}
leverageUsed = leverage \quad \text{when Leverage is typed} \\
maximumLeverage \quad \text{otherwise}
\end{gathered}
$$

$$
requiredMargin = \frac{notional}{leverageUsed}
$$

$$
requiredMarginPercent = 100 \times \frac{requiredMargin}{accountSize}
$$

$$
pnl = unitSize \times netRewardPerUnit
$$

$$
\begin{gathered}
liquidationDistancePercent = \frac{100}{leverageUsed} \\
- maintenanceMarginPercent
\end{gathered}
$$

$$
\begin{gathered}
liquidationDistance = entry \\
\times \frac{liquidationDistancePercent}{100}
\end{gathered}
$$

$$
\begin{gathered}
liquidationPrice = \\
\begin{cases}
entry \times \left(1 - \frac{liquidationDistancePercent}{100}\right) & \text{long} \\
entry \times \left(1 + \frac{liquidationDistancePercent}{100}\right) & \text{short}
\end{cases}
\end{gathered}
$$

$$
\begin{gathered}
liquidationBeforeStop = \\
liquidationDistancePercent \\
\le stopDistancePercent
\end{gathered}
$$

$$
breakEvenWinRatePercent = \frac{100}{1 + rr}
$$

$$
expectancyR = winRate \times rr - (1 - winRate)
$$

## Assumptions

- Fees are charged on notional at entry and on the exit.
- Stops and targets are assumed to fill at their exact prices — no slippage and no funding.
- Liquidation is an isolated-margin estimate with the full position margin posted and no added collateral. Exchange formulas differ slightly, so treat it as a planning estimate.
- The maximum leverage keeps a 20% cushion beyond the stop distance and rounds down to the highest multiple of 5. A manual leverage above it triggers the warning when liquidation comes before the stop.
- Distances and percentages are measured against the entry price.
- Results that need missing inputs stay blank. Wrong-side stop or target levels produce no distance or reward for that side.
- Risk fallbacks and "% of account" results need a positive account size; a typed currency risk still works without one.
- Recommended risk assumes the win rate and R/R are stable estimates; Kelly is sensitive to both.

## Worked example

Account size is \$10,000 with no Preferences risk per trade set. Enter Risk \$500, Entry price \$100, Target price \$110, Stop price \$95, Fee per side 0.1%, leave Leverage blank, and set Maintenance margin 0.5% and Win rate 50%.

- Direction is **long**; stop distance is \$5 (5%) and target distance is \$10 (10%).
- Loss per unit is `5 + (100 + 95) × 0.001 = 5.195` and net reward per unit is `10 − (100 + 110) × 0.001 = 9.79`, so R/R is **1.8845**, shown as **1.88R**.
- Kelly is `0.5 − 0.5 / 1.8845 = 0.2347`; recommended risk is **2.9335%** (**\$293.35**). Because Risk was typed as \$500, the calculator keeps **\$500** as the risk amount.
- Unit size is `500 / 5.195 = 96.2464` and notional is **\$9,624.64**.
- Maximum leverage is `100 / (5 × 1.2 + 0.5) = 15.38`, rounded down to **15×**.
- Required margin is `9,624.64 / 15 = 641.64`, so **\$641.64** (**6.42%** of account).
- Net PnL at target is **\$942.25**.
- Liquidation distance is **6.1667%** (\$6.17), giving a **\$93.83** liquidation price. Because 6.1667% is wider than the 5% stop distance, liquidation does not happen before the stop.
- Break-even win rate is **34.67%** and expectancy is **0.44R**.
- Typing **20×** leverage instead gives a 4.5% liquidation distance, before the 5% stop, so the warning triggers.
