# Alerts

## Rules and notes

- **New alert** creates a **Price** or **Percent** rule for one mapped symbol.
- Price modes are **Above**, **Below**, **Crossing** (needs a prior observed price) and **Range** (low below high, fires outside the range).
- Percent rules allow 1–1000%; **Down** and **Either** need a value below 100%. Change is `(price - reference) / reference × 100`, and the reference resets to the firing price when a rule fires.
- **Repeat**: **Once** pauses the rule after firing; **Cross-back** waits for the condition to clear; **Cooldown** fires again after 15–1440 minutes (default 60) while the condition holds.
- Notes are snapshotted into events and notifications. A dismissed or deleted event is not immediately recreated from unchanged levels or price.
- Deleting a trade alert clears that trade's target and stop after confirmation but keeps the trade.

## Auto-close and reviews

- Only open, mapped, non-sample crypto trades with a target or stop are checked with the same rules as [Journal](/documentation/journal) and listed alongside rules. A trade with no live price shows price unavailable.
- **gap** — both target and stop were crossed in one refresh; the trade stays open and you choose which level closed it (or edit the trade).
- **stale** — a stale quote never fires or closes; **Refresh price** retries with cooldown feedback.
- **conflict** — a background hit no longer matches the current trade or rule; edit or dismiss it.
- Activity opens on **Needs review** when a review exists, otherwise **All**, and keeps your later choice.

## Prices and notifications

- Quotes older than the trust window show **Stale · last known** and hide distance. Provider **Auto** tries Binance then CoinGecko; a pinned provider shows its error instead of switching. Manual refresh has a cooldown.
- **Alert notifications (while app is open)** controls open-trade notifications. Desktop browsers can enable foreground system notifications with browser permission; if a system notification fails, the alert notifications card reports it and Alerts Activity stays the inbox. Mobile browsers and installed mobile PWAs hide OS notification controls; Activity and reviews are the in-app inbox.
- **Background monitoring** is available in the Alerts status details sheet and in Preferences on Windows (tray-resident) and Android (periodic best effort), not in the browser or on iOS. It is a separate control from foreground notifications and rolls back with an error if setup fails. The card shows the last background check time or failure. On Windows, left-clicking the tray icon restores the window and right-clicking opens its menu.
- If automatic symbol mapping fails, a notice with **Retry** appears in Alerts and Preferences.
- Windows and Android native notifications group up to five items with a "+N more" suffix. Windows permission state follows Windows notification settings, delivery failures are reported on the alert notifications card, and clicking a visible Windows toast opens Alerts while Windows may not report clicks after the toast moves to the Action Center. On Android, tapping a foreground or background notification opens Alerts immediately, including when the app is already open. Blocked notifications point to **Windows Settings → System → Notifications**, the app's notification settings on Android, or browser site settings in a desktop browser. Notification text can reveal symbols or levels on the lock screen.
