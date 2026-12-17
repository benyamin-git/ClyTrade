# Getting Started

## The idea

ClyTrade puts every small trading tool in one place and opens on **Calculations** after a one-time guided setup, because that is what you need in the seconds before a trade — not a dashboard.

## First run

On a fresh install, or the first launch after upgrading an older release, ClyTrade opens a guided five-step setup:

1. **Welcome** — choose English or فارسی. The change applies immediately and sets the reading direction.
2. **Appearance** — preview Light, Dark and OLED, pick an accent, choose the App or System font, and turn glass effects on or off. Every choice applies live.
3. **Preferences** — review Trading defaults, Display, Market data and Interface in the same grouped cards used in Settings. Existing preferences are prefilled and kept; blank account size and risk per trade are allowed. Inline validation disables **Continue** until errors are fixed.
4. **Data** — choose **Start fresh** on an empty database or **Keep current data** when records already exist, load **Sample data**, or **Import a backup**. Existing data gets Merge or Replace with a Replace confirmation; an empty database treats an import as Replace. Data is applied only when you press **Finish setup**.
5. **Calculations** — a short tour of the Position Calculator rules and a worked example.

**Skip setup** is always available. Skipping or finishing marks setup complete on this device, keeps any live appearance or preference changes, and lands on **Calculations**. You can reopen the flow later from **Settings → Preferences → Setup → Run setup again**; when reopened it overlays the app, defaults to **Keep current data** when records exist, and returns to Preferences when closed. A full factory reset clears the completion flag and shows setup again; a Replace restore does not.

## A typical session

1. Find an opportunity outside ClyTrade.
2. Open **Calculations** and enter entry, stop, target and risk. Results update as you type; unused fields stay blank.
3. Place the trade on your exchange.
4. Log it in **Journal** for futures/perp trades or **Portfolio** for spot holdings. Alerts watch open crypto levels and custom rules.

## Layout

- The hamburger menu switches between the six tabs: Journal, Portfolio, Alerts, Calculations, Documentation and Settings.
- Subtabs sit in a bar under the top bar when a tab has more than one page.
- A skip link is the first focusable element; navigating moves focus to the main region and announces the new page. The browser title reflects the current tab/subtab.
- Pages scroll vertically; long lists and tables scroll inside their own region so surrounding controls stay put.
- **Settings → Data Controls** handles export, restore, sample data and the full reset.

## Local-first

ClyTrade runs entirely on your device in IndexedDB. There is no account, server or sync. Optional price features contact Binance and CoinGecko only while fetching prices; see **Alerts** and **Markets** for details. See **Data & Backups** for export, schema v4, sample flags and reset.
