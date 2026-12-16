# Position Calculator

## What it does

One calculator replaces the old separate position-size, margin, liquidation,
risk/reward, fees and PnL pages. Enter the numbers you already know in the
**Inputs** card; the answer hero above it shows the two numbers that usually
decide the trade: reward-to-risk and required margin. The grouped result cards
below hold the rest.

## How to use it

1. Open **Calculations** and fill in whatever you have. Nothing is required
   except an entry price.
2. Leave the fields you do not know blank. A blank input only hides the results
   that depend on it — the rest still calculate. A blank **Risk** uses the
   account risk percent from **Preferences**, or one-eighth Kelly when that is
   blank too. A blank **Fee** hides fee-dependent results, and a blank
   **Leverage** is filled with the calculated maximum leverage.
3. Read the answer hero and the **Position**, **Levels** and **Edge** groups as
   you type; there is no Calculate button. Long distances wrap rather than
   truncate.
4. Use **Clear** to start again.

## Why it works this way

- **One set of inputs.** Position size, margin, R multiples, PnL and
  liquidation share the same prices. Typing them once removes the old
  copy-and-paste between calculators.
- **The decision comes first.** R/R and required margin are the two numbers most
  people check before entering, so they sit in the hero above the form. Position,
  level and edge details stay below in fixed groups instead of a single wall of
  results.
- **Partial answers beat empty pages.** If you only know entry, stop and risk,
  you still get size and notional. Add a target and R/R, PnL and expectancy
  appear.
- **Risk includes fees.** The position is sized so that the stop loss plus the
  fees on both sides equals the risk amount. The maximum loss you typed stays the
  maximum loss.
- **Empty risk falls back in order.** A blank Risk uses the currency risk
  input first, then account size × Preferences risk percent, then one-eighth
  Kelly when both account size and win rate/R/R are available. Without an
  account size the account-based fallbacks and the "% of account" hint stay
  hidden, while a typed currency risk still sizes the position. The account
  risk fallback also appears in the Risk placeholder and hero margin share.
- **A blank fee is unknown.** Clearing the fee hides R/R, position size,
  margin, PnL, break-even and expectancy with a hint, while levels, leverage and
  liquidation still calculate. **Clear** restores the current Preferences fee
  and maintenance margin defaults and leaves Risk blank.
- **Leverage starts from the stop.** Leaving the leverage field blank uses the
  calculated maximum leverage: the highest multiple of 5 whose isolated
  liquidation distance stays at least 20% beyond the stop. A leverage you type
  always wins, and you get a warning when it would liquidate before the stop.
- **Direction is inferred.** A stop below entry means long; a stop above entry
  means short. Without a stop, the target decides. Direction-dependent results
  stay hidden until the prices make the direction clear.
- **The fee is per side.** The percentage you enter is charged on entry and
  again on the exit, so the R/R is never flattered by counting only one fee.
- **Recommended risk uses an eighth of Kelly.** Full Kelly is the
  growth-optimal fraction: `win rate − (1 − win rate) / R/R`. An eighth of it
  keeps sizing conservative when the win rate or R/R estimate is off.

## Formula

```
feePerSide      = feePercent / 100
stopMove        = direction is long ? entry − stop : stop − entry
targetMove      = direction is long ? target − entry : entry − target
lossPerUnit     = stopMove + (entry + stop) × feePerSide

rr              = (targetMove − (entry + target) × feePerSide) / lossPerUnit
winRate         = winRatePercent / 100
kellyFraction   = winRate − (1 − winRate) / rr
recommendedRisk = max(0, kellyFraction) / 8 × 100

riskAmount      = risk,
                  else accountSize × riskPercent / 100,
                  else accountSize × recommendedRisk / 100
unitSize        = riskAmount / lossPerUnit
notional        = unitSize × entry

maximumSafeLeverage = 100 / (stopDistancePercent × 1.2 + maintenanceMarginPercent)
maximumLeverage     = max(1, floor(maximumSafeLeverage / 5) × 5)
leverageUsed        = leverage, else maximumLeverage

requiredMargin        = notional / leverageUsed
requiredMarginPercent = requiredMargin / accountSize × 100
pnl                   = unitSize × (targetMove − (entry + target) × feePerSide)

liquidationDistancePercent = 100 / leverageUsed − maintenanceMarginPercent
liquidationDistance = entry × liquidationDistancePercent / 100
breakEvenWinRate = 1 / (1 + rr) × 100
expectancyR     = winRate × rr − (1 − winRate)
```

## Assumptions

- Fees are charged on notional at entry and at the stop or target.
- The stop and target are assumed to fill at their exact prices — no slippage,
  no funding.
- Liquidation uses isolated margin with the full position margin posted and no
  added collateral. Exchange formulas differ slightly, so treat it as a planning
  estimate.
- The maximum leverage keeps a 20% cushion beyond the stop distance and rounds
  down to a multiple of 5, so a manual leverage above it liquidates first.
- The account size comes from **Preferences**; margin as a share of the account
  is hidden when it is zero.
- Distances and percentages are measured against the entry price.
- R/R and PnL need a target and a fee percentage; wrong-side stop/target
  levels produce no distance or reward for that side.
- Risk fallbacks need a positive account size; account-based margin share is
  hidden when no account size is set.
- Recommended risk assumes the win rate and R/R are stable estimates; Kelly is
  sensitive to both.

## Fees in risk

The calculator always includes both per-side fees in its R denominator once a fee is entered. The Preferences **Include fees in risk** switch controls the Journal R metric for closed trades, not the calculator formula.
