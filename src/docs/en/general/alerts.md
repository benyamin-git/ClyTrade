# Alerts

## What it is for

The Alerts tab watches crypto prices without keeping a chart open. It covers custom price/percent rules and every open journal trade that has a target or stop. Hits appear in the in-app **Activity** timeline (the inbox on every platform) and, where supported, as operating-system notifications.

The page leads with a compact **Price status** line, then active rules as a single-column list, then the **Activity** timeline (newest 500 events). **Activity** opens on **Needs review** when a review item exists; otherwise it opens on **All**. The scope controls and the **Event type** filter narrow the same timeline. **Mark all read** and **Clear history** stay in the Activity header; clearing asks for confirmation.

## Rules and notes

- **Price rules** fire above, below, on crossing, or when leaving a range.
- **Percent rules** compare against a reference price and must use a value below 100% for Down/Either directions.
- **Repeat** is Once (pauses after firing), Cross-back, or Cooldown (15–1440 minutes, default 60).
- **Notes** saved on a rule appear on active rule rows and are snapshotted into created events. History rows and review cards show the event note, and grouped notifications append it.
- Rules can be paused, resumed, edited and deleted after confirmation. The edit sheet has a Delete section. Trade rows come from open journal trades; deleting a trade alert clears its target and stop after confirmation while leaving the trade open.
- Rule stale states are truthful: cached quotes older than 15 minutes are labeled **Stale · last known** instead of Current, and distance is hidden. The compact status line and details strip show **Prices live**, **Prices from cache**, **Prices stale**, **No active checks**, or the provider error, plus source, active provider, last success and unmapped counts.

## Automatic close

Auto-close is available only for open, crypto, mapped trades with at least one level. The toggle is disabled with a visible reason otherwise, and saving normalizes it off. The trade form validates stop/target direction geometry, timestamps and required exit/closed pairs; editing preserves clock time.

When enabled, a single fresh hit closes the trade at the exact target or stop, adds the `auto-closed` tag and a localized note including symbol, level, trigger reason, market price and time. Master switches are conservative:

- Price must be under 15 minutes old.
- If target and stop both cross in one refresh, nothing closes; a **gap** review lets you close at target or stop (or edit the trade). Gap review copy says the trade changed when its levels changed.
- If price is stale, nothing closes; a **stale** review offers **Refresh price**. Refresh shows loading, success, cooldown and failure feedback. Stale review copy distinguishes a stale rule from a stale trade.
- A background hit that no longer matches the trade/rule (edited, closed, missing, or older than 24 hours) becomes a **conflict** review; its copy explains editing and dismissing, not a non-existent close action.
- Review cards explain whether they are about a trade or a rule; deleting a single event asks for confirmation and keeps dedupe claims so it does not immediately recreate.

## Prices, budgets and status

There is no price server; the app calls Binance and CoinGecko over HTTPS. A cache in IndexedDB is shared by screens, but scheduler state, in-flight requests and token budgets live per browser tab and are not shared across tabs. Refresh TTLs: list pages and the foreground timer 5 minutes, open forms 30 seconds, manual refresh a 60-second cooldown.

The stale guard is 15 minutes: old cached prices are never used to fire or auto-close. Budgets: Binance 60 requests and 1,200 weight per minute; CoinGecko 6 requests per minute keyless or 30 per minute with a key (2-second spacing). Failures retry/back off with visible error classifications; Auto tries Binance then CoinGecko; a pinned provider surfaces its error instead of switching silently. Only crypto gets automatic prices; other markets stay manual.

## Notifications and background monitoring

**Alert notifications (while app is open)** is separate from **Background monitoring** in both Alerts status details and Settings → Preferences:

- **Desktop browser (PWA)**: system notifications are allowed through browser permission; the app uses the service worker notification path when available and falls back to the Notification constructor. Failures are surfaced with an in-app fallback message: alerts always remain in Alerts Activity.
- **Mobile browser / PWA**: OS notification enable controls are hidden. The copy explains that alerts appear in **Alerts Activity and review** while the app is open; that timeline is the mobile inbox. No mobile OS notification permission is requested.
- **Android and Windows**: foreground and background system notifications remain supported. Android foreground notifications use the native alerts channel/icon/grouping; Windows and Android notification taps route to `/alerts/overview`.
- **Windows denied guidance**: blocked copy points to **Windows Settings → System → Notifications** for ClyTrade, never browser-site settings. Android/iOS denied states point to system settings. Desktop web denied states point to browser-site settings.
- **Background monitoring** needs a native app: Windows checks every 5 minutes while tray-resident; Android schedules WorkManager about every 15 minutes (best effort under Doze). The toggle waits for the snapshot and native schedule, persists only on success, and rolls back with an error on failure. Enabling asks for notification permission when needed. iOS and the PWA have no background mode.

Background monitoring adds checks while ClyTrade is closed; it is not a replacement for the foreground permission. Native code never writes IndexedDB: it reads `background-snapshot.json` (protocol v2 with generation, quota, localized notification template including notes) and queues `background-events.json` with per-event IDs. The webview imports events on open/resume, revalidates direction, levels, age and generation, closes only when eligible, prunes history to 500, and acknowledges only the IDs it read. Dedupe state is durable across restarts, queue clears and deletion. Native quota files track combined web + native CoinGecko monthly usage; the snapshot only includes the API key while monitoring is enabled.

Multiple hits in one poll become one grouped notification with up to five symbol · kind · level items (plus readable notes) and a localized “more” suffix. Notification text can reveal a symbol or level on a lock screen; there is no privacy mode.

## The CoinGecko key

CoinGecko works keyless with a 6 requests/minute local budget. An optional free Demo key raises the local budget to 30 requests/minute with 2-second spacing, within the plan's roughly 10,000 monthly calls. The key is masked in Preferences, saved explicitly with success/failure feedback, stored only on this device, excluded from every backup, and sent only to CoinGecko as a request header. While background monitoring is on, the app-private snapshot contains the key for native polling; that file never leaves the device and is not exported.

## Why it works this way

- Rules first and triage surfaced: active rules are the setup you return to edit; Activity stays a single timeline and opens on Needs review so pending decisions are never buried.
- A server would break the local-first promise; direct provider requests keep the app account-free.
- The 15-minute stale guard prefers a missed alert to a wrong close, and exact target/stop levels keep R multiples and equity curves predictable.
- Ambiguity goes to review; background is best effort. No OS guarantees exact timing, so the UI says so.
