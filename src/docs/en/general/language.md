# Language & Direction

ClyTrade ships in English and Persian (فارسی). Choose the language in first-run Welcome, or in **Settings → Preferences → Interface** / onboarding Preferences; changes apply immediately without reload and are stored in Preferences (included in backups).

## What changes

- Every label, hint, validation message, notification template and chart annotation switches language.
- Persian turns the interface right-to-left: navigation, tables and list indentation mirror; charts stay left-to-right so they match exchange charts and trading tools.
- Dates use the Gregorian calendar with Persian month labels. **Persian date-input limitation:** the native browser/OS `<input type="date">` date picker follows the browser/OS locale and direction, not ClyTrade's Persian labels; the displayed date field is left-to-right (Latin digits, Gregorian value) and can look different from the localized dates in tables. A fully localized date picker is future work, not claimed as fixed.
- Numbers keep Latin digits (`1234.5`) even in Persian text, including price, size, R and PnL values. Numeric inputs use `dir="ltr"` with bidi isolation while labels and units align logically for RTL, so negative signs and decimals do not flip sides.
- Persian uses Vazirmatn with adjusted line heights (14/22 and 16/26) unless System font is selected; labels drop uppercase/tracking.

## Why these choices

Latin digits stay copy-pasteable into exchange forms and avoid numeral-system parsing ambiguity. Gregorian dates match what the native picker edits, avoiding a table/form mismatch beyond the picker's own locale limitation. Left-to-right charts are the financial convention regardless of language, and keeping numeric input values LTR prevents bidi sign errors.

## Backups and adding languages

Language lives with other preferences in JSON backups (schema v4), so restoring on another device keeps the interface language. Translations live in `src/i18n/en.ts` (source of truth) and `src/i18n/fa.ts`; TypeScript and dictionary tests fail if keys/placeholders drift. Documentation bodies live under `src/docs/en/` and `src/docs/fa/`; every registered guide ships a distinct Persian body and the test suite enforces it.
