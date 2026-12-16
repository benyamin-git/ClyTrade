# Data & Backups

## Where data lives

All data is stored in IndexedDB on your device in a database named `clytrade`. Journal, holdings, preferences, settings, alert rules, alert history and dedupe claims stay local. Where supported, ClyTrade requests persistent storage so the database is less likely to be evicted under disk pressure. That protection is not a backup — keep exporting files.

Optional price fetching contacts Binance and CoinGecko only while fetching prices, sending symbol/coin identifiers (and the optional CoinGecko key as a header to CoinGecko only). There is no account, analytics server or cloud sync. The optional key is stored on this device, masked in Preferences, excluded from backups, and included in the app-private background snapshot only while background monitoring is enabled.

## Export

Settings → Data Controls → **Export backup** produces one JSON file (schema **v4**). On iPhone/iPad it opens the iOS share sheet; elsewhere it downloads directly:

```json
{
  "app": "clytrade",
  "schemaVersion": 4,
  "exportedAt": "…",
  "data": {
    "trades": [],
    "assets": [],
    "settings": [],
    "priceAlerts": [],
    "alertEvents": [],
    "alertDedupe": [],
    "ui": {
      "theme": "dark",
      "accent": "blue",
      "font": "app",
      "glass": "on",
      "followsSystem": false
    }
  }
}
```

The `settings` array includes preferences and interface language; `ui` carries theme, accent, font and glass. Older backups without `ui` or `alertDedupe` still import with safe defaults. Data Controls shows the local-only **last backup** time and a periodic reminder when you have not exported for 14 days. That timestamp is device-local and never travels in backups or syncs.

## What is not in a backup

- The optional **CoinGecko API key** (a secret; replace import clears it, merge keeps the local one).
- **Price cache** and **symbol lists** (rebuilt from providers).
- **The native background queue, snapshot and native quota state** (specific to one install).
- **Local-only settings** such as last export time and onboarding completion flag; restore never overwrites or resets them.

## Restore semantics

Pick a mode, then a backup file. Files are size-checked and validated before anything is written; invalid JSON, invalid backups, future schema versions, duplicate IDs and oversized files are rejected with a localized message and no changes.

- **Merge** merges records by ID (trades, assets, alerts, events, dedupe) but keeps local preferences and appearance. It imports records only; it does not overwrite the local `preferences` row or `ui`.
- **Replace** asks for confirmation naming the datasets, then replaces records, settings/preferences and dedupe. After a successful replace, backup `ui` appearance is restored. The confirmation is required in Data Controls and in onboarding; canceling leaves data untouched.
- **Restore from onboarding**: on an empty database an import behaves as Replace and restores backup settings/appearance. With existing data, Merge keeps local preferences/appearance and imports records only; Replace replaces everything after confirmation and restores settings/appearance. Import failure stays in onboarding at the Data step with an error.
- Replace restore does **not** re-trigger onboarding; the completion flag is device-local.
- Older v1/v2/v3 backups still import with safe defaults (auto-close off, legacy sample IDs marked `isSample`, crypto assets auto-price on, other markets manual, legacy appearance/font/glass defaults). A backup from a newer schema is refused rather than partially restored.

## Sample data

**Load sample data** adds deterministic example trades and assets with backend `isSample: true` flags; there are no visible sample tags, and samples remain samples through edits. Loading again refreshes only samples without duplicating them or touching your records. **Remove sample data** persistently removes only sample records; after a load an **Undo** action appears in Data Controls and a dismissible landing banner after onboarding Finish. Sample records are excluded from background watching and trading stats where appropriate.

## Factory reset

**Reset all data** performs a full factory reset after confirmation: trades, assets, preferences/settings, appearance (theme/accent/font/glass), language mirror, alert rules/history/dedupe, price/symbol caches, last-backup timestamp, native background state and onboarding completion are cleared, and the app reopens onboarding. There is no undo — export first. Replace restore does not trigger this reset.

## Why it works this way

One human-readable JSON file with an explicit schema version can be inspected and migrated. Secrets, caches and per-install native state stay out. Deterministic sample IDs and backend flags make samples idempotent, removable and safely isolated. Merge keeps your local settings and look while Replace is a full, confirmed restore; local-only flags survive restores so backups never re-trigger setup.
