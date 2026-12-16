# Filtering

## What it is for

Every list and stats view in Journal and Portfolio narrows without leaving the page. Both use one **Filters** button opening a sheet with all controls for that page. Two deliberate exceptions stay inline: the Journal Stats time range and the Journal Overview status control.

## The Filters button

- Each page shows one compact **Filters** button above its list or charts. Active filters show a badge with the number of active groups.
- Journal Overview keeps **All / Open / Closed** beside the list; it shares status with the sheet and narrows only the list. The Overview snapshot always describes every trade.
- Journal Stats keeps its time range (7D / 30D / 90D / YTD / All) inline; the same range also appears in the sheet.
- **Clear all** in the sheet footer clears every filter on the page, restoring Stats range to the page default.
- Filters are page-local and reset when leaving the page; filtered empty states differ from truly empty data and offer an appropriate action.

## The sheet

- Sections hold search, markets, direction, status, tags, strategies, dates, price & size, duration, performance, outcome and presence (has stop/target/notes/tags). Stats adds time range.
- Sections start collapsed; a section with an active filter opens automatically the first time the page is open, then respects user toggles.
- Changes apply live; **Done** only hides the sheet.
- Duration fields are in **days** with decimals allowed (0.5 = 12 hours); placeholders show data bounds, and values are kept exactly as typed for ranges.
- Multi-select lists are plain toggle buttons with no search of their own; the Search section matches symbol, strategy, note and tags (Journal) or symbol, name and note (Portfolio).

## How conditions combine

- Different sections are AND; multiple values inside one section are OR.
- Outcome is a single choice (Wins/Losses/Break-even); tapping the active choice clears it. There is no all button because an untouched group already means all.
- Numeric filters are Min/Max ranges; blank ends mean unbounded. If no usable range exists, inputs are disabled with a note.
- Presence filters have Any / Has / Missing states, so missing stop or notes is searchable.

## Why it works this way

One tidy sheet gives dense trading views room; the two inline controls are the most frequent cuts. The Overview snapshot is the unfiltered baseline while Stats numbers follow filters. Per-page in-memory filters never surprise you after navigating away. Filtered totals are real totals, and active group badges make hidden filters visible.
