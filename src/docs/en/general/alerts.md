# Alerts

## What it is for

Alerts watches crypto prices and open journal trades without keeping a chart open. It covers custom price and percent rules plus every open trade that has a target or stop. Hits appear in the in-app **Activity** timeline — the inbox on every platform — and, where supported, as operating-system notifications.

The page leads with a compact **Price status** line. Opening it shows the status strip plus **Alert notifications (while app is open)** and **Background monitoring**. Active rules render above Activity as a single-column list. Activity is a single timeline: **Mark all read** and **Clear history** stay in its header, clearing history asks for confirmation, and the status scope and **Event type** controls filter the timeline. Activity opens on **Needs review** when any review item exists, otherwise on **All**; that initial choice is not forced again after you change it.

## Rules and notes

- **New alert** creates a **Price** or **Percent** rule. Enter one symbol and choose its provider mapping.
- Price modes are **Above**, **Below**, **Crossing** and **Range**. Above and Below compare the price with the threshold; Crossing needs a prior observed price to cross the threshold; Range requires a low below a high, both greater than 0, and fires when the price is outside the range.
- Percent rules use a percentage greater than 0 and at most 1000% and a direction of **Up**, **Down** or **Either**. Down and Either require a percentage below 100%. The reference price is the current quote when the rule is created, or the existing stored reference when editing without changing it. Change is `(price - reference) / reference × 100`. Up fires when change is at least the percentage, Down when change is at most the negative percentage, and Either when the absolute change is at least the percentage. When a rule fires, its reference resets to the firing price.
- **Repeat** offers **Once** (pauses the rule after firing; resume it manually), **Cross-back** (waits until the condition clears before firing again) and **Cooldown** (15–1440 minutes, default 60; fires again once the cooldown has elapsed while the condition still holds). Required fields and messages are validated before saving.
- **Notes** saved on a rule show on active rule rows. They are snapshotted into created events and shown in history rows, review cards and grouped notifications. Editing the rule keeps its note.
- Rule actions are pause, resume, edit and delete, each confirmed where needed. Deleting a trade alert clears that trade's target and stop after confirmation while keeping the open trade.
- An event that is dismissed or deleted is not immediately recreated from the same unchanged trade, rule or price; it can appear again after the trade or rule levels change.

## Automatic close and reviews

- Every open trade with at least one target or stop appears as a trade row. If no live price is available for a row (non-crypto markets or unmapped crypto), it shows price unavailable. Target and stop hits are detected: for a long trade the target is crossed upward and the stop downward, and for a short trade it is reversed. Auto-close in the trade follows the rules in [Journal](/documentation/journal).
- Reviews hold events that need a decision before anything changes:
  - **gap** review: both target and stop were crossed in one refresh. The trade stays open; choose close at target or stop, or edit the trade. If the trade changed so the gap is no longer actionable, the review notes that the trade changed.
  - **stale** review: a stale quote never fires or closes. A stale rule or trade review offers **Refresh price** with loading, success, failure and cooldown feedback.
  - **conflict** review: a background hit no longer matches the current trade or rule. Edit or dismiss it; background checks apply only to a matching open trade or rule.
- The review hero explains that the listed events are held for review. Review cards explain whether they are about a trade or a rule. Each event has a delete action with confirmation. When there are no events, Activity shows its empty state.

## Status and prices

- Cached quotes older than the trust window are labeled **Stale · last known** and their distance is hidden. The status line and details strip show live, cache, stale, no active checks or provider error states, plus source, active provider, last success and unmapped count.
- Provider choice is **Auto** (tries Binance then CoinGecko) or a pinned provider. A pinned provider shows its error instead of switching silently. Manual refresh has a temporary cooldown shown in the UI. Monthly CoinGecko usage is visible in the details.

## Notifications and background monitoring

**Alert notifications (while app is open)** appears in both the Alerts status details and Preferences. **Background monitoring** is available in the Alerts status details sheet.

- **Desktop browser:** system notifications while the app is open use browser permission and the browser's system notification support. If showing a notification fails, the app shows an in-app fallback message and alerts remain in Activity.
- **Mobile browser or installed PWA:** no OS notification controls are shown on mobile; Activity and review are the in-app inbox while the app is open.
- **Windows and Android native:** foreground and background system notifications are grouped with up to five items and a "+N more" suffix. Tapping a notification opens Alerts. When permission is denied, the guidance points to the right system or browser settings: **Windows Settings → System → Notifications**; Android/iOS system settings; desktop browser site settings.
- **Background monitoring:** checks periodically while the app is closed on Windows (tray-resident) and Android (periodic best effort). It is unavailable in the browser and on iOS. Enabling asks for notification permission when needed and saves only after background monitoring is ready; if setup fails, the change rolls back with an error. The foreground notification permission and background monitoring stay separate controls.
- Notification text can reveal a symbol or level on the lock screen; there is no privacy mode.

## Related guides

See [Journal](/documentation/journal) for trade levels and auto-close, [Position Calculator](/documentation/position-calculator) for risk and R/R, and [Markets & Symbols](/documentation/markets-and-symbols) for provider mapping.
