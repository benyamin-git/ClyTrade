# Trading Concepts & Terminology

Common trading terms and how ClyTrade names them.

## Trades and positions

- **Trade** — also called position, fill, lot — is a leveraged position recorded in Journal.
- **Holding** — also called coin, token, bag — is a spot asset.
- **Long / Short** — also called long, buy, bullish; short, sell, bearish — is the direction of a trade.
- **Entry price** — also called fill price, open price — is the price a trade opens at.
- **Exit price** — also called close price, closing fill — is the price a trade closes at.
- **Stop price** — also called stop-loss, SL, stop — is the price that closes a trade at a loss.
- **Target price** — also called take-profit, TP, profit target — is the price that closes a trade at a profit.
- **Size** — also called quantity, qty, contracts — is the amount of the asset a trade controls.
- **Notional** — also called exposure, position value — is the total value of a position.
- **Holding period** — also called duration, time in trade — is how long a trade stays open.

## Leverage, risk and costs

- **Leverage** — also called multiplier, gearing — is the exposure controlled per unit of margin.
- **Margin** — also called collateral, initial margin, isolated margin — is the capital posted to open a position.
- **Maintenance margin** — also called maintenance requirement, maintenance rate — is the minimum margin needed to keep a position open.
- **Liquidation** — also called liq, forced close, margin call — is the exchange closing a position when margin runs out.
- **Fees / Fee per side** — also called commission, trading fee, taker/maker fee — is the cost of entering and exiting.
- **Funding** — also called funding rate, swap — is a periodic payment between longs and shorts; ClyTrade has no separate field, so include it in Fees if you want it reflected.
- **Slippage and fills** — also called slippage, fill, partial fill — is the gap between expected and filled prices; ClyTrade assumes exact fills at the quoted or level price.
- **Risk** — also called risk per trade, risk amount, 1R — is the amount lost if the stop is hit.
- **RR** — also called risk-to-reward, reward-to-risk, risk-reward ratio — is reward divided by risk.
- **R multiple** — also called R, R-value, R-multiple — is profit or loss in multiples of risk.
- **Open risk** — also called total open risk, risk if all stops hit — is the combined risk across open trades.

## Results and performance

- **Net PnL / Unrealized PnL** — also called realized P&L, closed profit/loss; unrealized P&L, paper P&L, mark-to-market — is profit or loss on closed trades in Journal and on open holdings in Portfolio.
- **Average cost** — also called cost basis, average entry, cost, break-even price — is the average price paid for a holding.
- **Allocation** — also called weight, portfolio share — is a holding's share of portfolio value.
- **Win rate** — also called hit rate, success rate — is wins divided by closed trades.
- **Profit factor** — also called PF, gross win/loss ratio — is gross profit divided by gross loss.
- **Average R / Expectancy** — also called average R, expectancy, expected value, edge — is the mean result per trade in R terms; **Average R** is in Journal Stats and **Expectancy** in Calculations.
