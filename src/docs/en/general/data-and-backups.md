# Data & Backups

## Where data lives

All data is stored locally on your device. There is no account, server or cloud sync, and data is cleared by uninstalling the app or clearing browser storage. Optional price fetching contacts Binance and CoinGecko only while fetching prices. The optional CoinGecko Demo API key is stored locally, masked in Preferences, never exported, and sent as a header only to CoinGecko.

## Export and what is included

Settings → Data Controls → **Export backup** creates one backup file containing trades, holdings, preferences/settings (including interface language), alert rules and alert history, and appearance (theme, accent, font, glass). On iPhone/iPad it opens the share sheet; elsewhere it downloads. Data Controls shows the last backup time and a gentle reminder when you have never exported or have not exported recently. The last backup time is device-local only.

## What is not backed up

- The optional CoinGecko key. It is never included in backups and stays local when importing or restoring; a full factory reset clears it.
- Price cache and provider symbol lists, which are rebuilt from the providers.
- Background-monitoring state and the Windows close choice (hide to tray or quit) specific to this install.
- Device-local settings such as the last backup time and onboarding completion.

## Restore and import

Choose a mode, then a file. Validation rejects invalid or oversized files and newer backups with a localized error and makes no changes. Older backups import with safe defaults; newer backups are refused.

- **Merge** merges records by ID (trades, assets, alert rules and alert history), keeps your local preferences and appearance, and imports records only.
- **Replace** asks for confirmation naming the affected datasets, then replaces records, preferences/settings (restoring the backup interface language) and appearance/theme settings. Local-only settings, device-local background and close choices, and the CoinGecko key remain.
- From onboarding, importing into an empty database acts as Replace and restores settings/appearance. With existing data, choose Merge (records only; local preferences and appearance kept) or Replace after confirmation. If the import fails, onboarding stays on the Data step with an error.
- Restoring does not re-trigger onboarding or a factory reset.

## Sample data

Loading sample data adds example trades and assets marked as samples without visible sample tags; they stay samples through edits and are excluded from alerts and background checks. Loading again refreshes only samples without touching your records. **Remove sample data** persistently deletes only samples. After loading, an **Undo** action appears in Data Controls and a dismissible landing banner appears after onboarding Finish.

## Factory reset

**Reset all data** asks for confirmation, then performs a full factory reset: trades, assets, preferences/settings, appearance (theme/accent/font/glass), interface language choice, alert rules and history, caches, sample data, the last-backup marker, background-monitoring state and onboarding completion are cleared, and the app returns to first-run setup. There is no undo, so export a backup first. Replace restore does not trigger this reset.
