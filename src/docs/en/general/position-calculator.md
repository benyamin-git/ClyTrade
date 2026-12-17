# Position Calculator

## What it does

The Position Calculator is one live calculator for position size, margin, R/R, PnL, break-even win rate, expectancy and liquidation. Results update as you type; there is no Calculate button. The answer hero shows R/R and required margin, and the result groups cover:

- **Position** — notional and unit size.
- **Levels** — stop and target distance, liquidation distance and liquidation price.
- **Edge** — net PnL, break-even win rate, expectancy and recommended risk.

Inputs survive tab navigation and reset on full reload. **Clear** restores the current Preferences fee and maintenance margin defaults and leaves Risk blank.

## Inputs

| Input                | Behavior                                                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Risk                 | Optional currency amount. Blank falls back to account risk percent from Preferences multiplied by account size, then one-eighth Kelly when win rate and R/R are available. |
| Entry price          | Required, greater than 0.                                                                                                                                                  |
| Target price         | Optional. Must be on the correct side of entry for the inferred direction.                                                                                                 |
| Stop price           | Optional. Must be on the correct side of entry for the inferred direction.                                                                                                 |
| Fee per side %       | Blank hides fee-dependent results with a hint; levels, leverage and liquidation still show.                                                                                |
| Leverage             | Blank uses the calculated maximum. Manual leverage wins and warns if liquidation would come before the stop.                                                               |
| Maintenance margin % | 0–100, prefilled from Preferences.                                                                                                                                         |
| Win rate %           | 0–100, optional; used for Kelly and expectancy.                                                                                                                            |

Account size and risk per trade come from **Preferences**. The currency shown is display-only.

## Direction and fallbacks

- Direction is inferred from the stop: below entry means long, above entry means short. Without a stop, the target decides: above entry means long, below entry means short. Levels on the wrong side produce no distance or reward for that side.
- A blank Risk falls back in order: account size × Preferences risk per trade, then one-eighth Kelly from win rate and expected R/R. Without a positive account size, account-based results and "% of account" hints stay hidden, while a typed currency risk still sizes the position.
- A blank Fee is treated as unknown: fee-dependent size, margin, R/R, PnL, break-even win rate, expectancy and recommended risk stay hidden, while levels, leverage and liquidation still calculate.
- Recommended risk is one-eighth Kelly. It is shown in Edge, and when Risk is blank and no account risk percent is set it also sizes the position. **Include fees in risk** in Preferences affects the Journal R metric, not this calculator; the calculator always includes both per-side fees in its R denominator once a fee is entered.
- A manual leverage above the calculated maximum is accepted and shows a warning when liquidation would occur before the stop.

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
lossPerUnit = stopDistance + (entry + stop) \times feePerSide
$$

$$
netRewardPerUnit = targetDistance - (entry + target) \times feePerSide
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
recommendedRiskPercent = \frac{\max(0, kellyFraction)}{8} \times 100
$$

$$
riskAmount = \begin{cases} risk & \text{when Risk is typed} \\ accountSize \times \frac{riskPercent}{100} & \text{when risk per trade is set in Preferences} \\ accountSize \times \frac{recommendedRiskPercent}{100} & \text{otherwise, when Kelly is available} \end{cases}
$$

$$
unitSize = \frac{riskAmount}{lossPerUnit}
$$

$$
notional = unitSize \times entry
$$

$$
maximumSafeLeverage = \frac{100}{stopDistancePercent \times (1 + 0.2) + maintenanceMarginPercent}
$$

$$
maximumLeverage = \begin{cases} \max\left(1, \left\lfloor \frac{maximumSafeLeverage}{5} \right\rfloor \times 5\right) & \text{when } maximumSafeLeverage \ge 1 \\ \text{none} & \text{otherwise} \end{cases}
$$

$$
leverageUsed = \begin{cases} leverage & \text{when Leverage is typed} \\ maximumLeverage & \text{otherwise} \end{cases}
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
liquidationDistancePercent = \frac{100}{leverageUsed} - maintenanceMarginPercent
$$

$$
liquidationDistance = entry \times \frac{liquidationDistancePercent}{100}
$$

$$
liquidationPrice = \begin{cases} entry \times \left(1 - \frac{liquidationDistancePercent}{100}\right) & \text{long} \\ entry \times \left(1 + \frac{liquidationDistancePercent}{100}\right) & \text{short} \end{cases}
$$

$$
liquidationBeforeStop = liquidationDistancePercent \le stopDistancePercent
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

Related guides: [Journal](/documentation/journal), [Portfolio](/documentation/portfolio), [Trading Concepts & Terminology](/documentation/trading-concepts-and-terminology).
