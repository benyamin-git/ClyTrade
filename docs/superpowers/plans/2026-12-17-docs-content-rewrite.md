# ClyTrade 0.13.3 Documentation Content Rewrite — Implementation Plan

**Spec:** [`docs/superpowers/specs/2026-12-17-docs-content-rewrite-design.md`](../specs/2026-12-17-docs-content-rewrite-design.md)
**Status:** Final
**Date:** 2026-12-17
**Baseline:** `f9bb1b3` (`docs: refresh v0.13.2 release docs and roadmap`)
**Issue:** Docket `clytrade` #33 (stays open; no settlement)
**Planning outputs:** spec committed before this plan; do not push.

## Global constraints (copied verbatim from the spec)

- Node 22 (`>=22.12`, use nvm); TypeScript strict; no code comments added unless
  requested.
- `src/calculations/**` is protected: do not modify it. The live calculator math
  is `src/features/calculations/logic/positionCalculator.ts`; journal/portfolio
  formulas come from the protected pure modules.
- Documentation bodies live at `src/docs/{en,fa}/general/<slug>.md`; filename is
  the slug; slugs/titles/groups are exactly the approved nine below.
- Plain behavior only: omit internal thresholds, budgets/quotas, schema numbers,
  JSON/backup structure dumps, IndexedDB/Dexie names, native snapshot/queue
  protocol, CSS tokens, route paths and diagnostic internals. Keep formula
  constants, worked-example numbers and visible form validation limits.
- Complete mirrored English/Persian guides: established Persian trading terms
  with the English term in parentheses on first mention; every registered guide
  has a distinct non-empty Persian body with matching heading and display-math
  counts.
- Math dependencies: `remark-math@^6.0.0`, `rehype-katex@^7.0.1`,
  `katex@^0.19.1`; import KaTeX CSS; display math is `dir="ltr"` and horizontally
  scrollable in RTL docs.
- Links in docs: root-relative app routes use same-tab React Router links;
  external links use `target="_blank" rel="noopener noreferrer"`.
- Documentation tab UI layout stays as shipped in 0.13.2 (featured Getting
  Started card + grouped card grid; plain scrollable doc pages; existing subtab
  bar); only copy/metadata changes.
- No release actions: no version bump, tag, GitHub release, Pages deploy, push
  or Docket mutation; no changes outside docs/Markdown/registry/i18n/tests/
  README/AGENTS/config listed in the plan.

## Task graph / ordering

- **T01** Markdown renderer (math + links) → **T02** registry/layout/metadata +
  meta deletions + terminology guide.
- **T02** → **T03** (Position Calculator + Journal) → **T04** (Portfolio + Data &
  Backups) → **T05** (Getting Started + Markets & Symbols) → **T06** (Alerts +
  Filtering & Stats) → **T07** (references, parity guards, final verification).
- T03–T06 are independent of each other once T02 lands; execute in numeric order
  so `content.test.ts` stays green at each commit.
- All commands run with Node 22:
  `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 22 >/dev/null`.

---

## Phase 1 — Renderer and structure

### T01 — Math rendering and in-app documentation links

- **Depends on:** none.
- **Files:**
  - `package.json`, `package-lock.json`: add dependencies
    `remark-math@^6.0.0`, `rehype-katex@^7.0.1`, `katex@^0.19.1`.
  - `src/main.tsx`: `import 'katex/dist/katex.min.css'` (after the fontsource
    imports, before `@/styles/global.css`).
  - `src/ui/components/Markdown.tsx`: keep
    `Markdown({ children }: { children: string })`. Add
    `remarkPlugins={[remarkGfm, remarkMath]}` and
    `rehypePlugins={[rehypeKatex]}`. Add local helper
    `isInternalHref(href: string | undefined): href is string` returning true for
    root-relative paths starting `/` and not `//`. In the `a` renderer: internal
    hrefs render `react-router`'s `<Link to={href}>` with the current link
    classes (same tab, no `target`); external links keep current `<a>` classes
    with `target="_blank" rel="noopener noreferrer"`. Add a `span` renderer
    override: if `className` is a string containing `katex`, render with
    `dir="ltr"`; if it contains `katex-display`, also add `overflow-x-auto` (via
    `cn` or class concatenation) so wide display equations scroll horizontally.
    Keep MathML/HTML output from KaTeX.
  - `src/ui/components/Markdown.test.tsx`: add tests for inline `$...$` and
    display `$$...$$` math rendering KaTeX output, display math carrying
    `dir="ltr"` inside an RTL wrapper, root-relative link rendering same-tab
    router link (no `target`) and navigating, external link keeping
    `target="_blank"`/`rel="noopener noreferrer"`. Wrap link tests in
    `MemoryRouter`; keep all existing GFM/table/code/title tests passing.
- **Verification:** run
  `npx vitest run src/ui/components/Markdown.test.tsx && npm run typecheck && npm run lint && npm run build && npm audit --audit-level=high`.
  Expected: all tests/typecheck/lint/audit pass; build succeeds; `dist/assets`
  contains KaTeX CSS/font assets (check
  `find dist/assets -iname '*katex*' | head` and
  `grep -l 'katex' dist/assets/*.css`) and the PWA workbox precache includes
  emitted `woff2`/CSS assets.
- **Commit:** `feat(markdown): render math and in-app links in guides`

### T02 — Guide registry, slugs, metadata, meta-page removal and terminology guide

- **Depends on:** T01.
- **Files:**
  - `src/docs/registry.ts`: slug extraction from filename only
    (`slugFromPath(path: string): string` returns basename without `.md`); replace
    `DOCS` with the nine approved entries in order using group keys
    `docs.groups.start`, `docs.groups.trading`, `docs.groups.reference` and item
    keys `docs.items.<slug>.title`/`.summary`. Keep `getDoc`, `getDocGroups`,
    `pickBody` signatures unchanged.
  - `src/i18n/en.ts`, `src/i18n/fa.ts`: replace the `docs` section with the exact
    copy table from the spec (featured title/open/promo, three groups, nine
    `items.<slug>.title/.summary`). Remove old group keys
    (`basics`/`features`/`calculators`) and old item keys
    (`design-philosophy`, `ai-usage`, `releases`, `markets`, `filtering`,
    `themes`, `language`, `calculator-overview`).
  - Delete both locales' files:
    `src/docs/{en,fa}/general/design-philosophy.md`,
    `ai-usage.md`, `releases.md`, `themes.md`, `language.md`.
  - Move/rename both locales' files and remove empty `calculators/` dirs:
    `calculators/overview.md` → `general/position-calculator.md`;
    `general/markets.md` → `general/markets-and-symbols.md`;
    `general/filtering.md` → `general/filtering-and-stats.md`.
  - Create `src/docs/en/general/trading-concepts-and-terminology.md` and
    `src/docs/fa/general/trading-concepts-and-terminology.md` per spec content
    map section 2 (cross-style tables of ~20–25 concepts and synonyms mapped to
    ClyTrade terms; Persian adds English terms in parentheses on first mention;
    internal links to calculator/journal/portfolio/alerts guides).
  - `src/features/calculations/registry.ts`: `docSlug: 'position-calculator'`;
    `src/features/calculations/pages/CalculatorPage.test.tsx`: update the test
    prop to `position-calculator`.
  - `src/i18n/dictionaries.test.ts`: update filtering summary key to
    `docs.items['filtering-and-stats'].summary`; add assertions that removed
    meta item/group keys are absent in both dictionaries.
  - `src/docs/registry.test.ts`: group order becomes
    `['Start here', 'Trading tools', 'Reference']`; update Persian title lookup
    to `position-calculator`; add assertions `getDoc` returns undefined for old
    slugs `calculator-overview`, `markets`, `filtering`, `themes`, `language`,
    `design-philosophy`, `ai-usage`, `releases` (while body parity/distinctness
    tests stay).
  - `src/features/docs/pages/DocsHomePage.test.tsx`: update featured copy,
    featured link `/documentation/getting-started`, new groups/counts
    (Start here grid: 1 card Terminology; Trading tools: 4; Reference: 3;
    total 8 list items + featured card), new slugs and titles/summaries.
  - `src/docs/content.test.ts`: remove assertions referencing deleted meta
    pages; update moved-file paths (`general/position-calculator.md`,
    `markets-and-symbols.md`, `filtering-and-stats.md`); keep existing surviving
    content assertions intact until T03–T06 rewrite them; add terminology guide
    assertions (en contains `stop-loss`, `take-profit`, `R multiple`,
    `unrealized`; fa contains `تارگت`, `حد ضرر`, and English terms in
    parentheses on first mention such as /تارگت \([^)]*[A-Za-z][^)]*\)/); keep
    README block unchanged for now.
- **Verification:** run
  `npx vitest run src/docs/registry.test.ts src/docs/content.test.ts src/features/docs/pages/DocsHomePage.test.tsx src/i18n/dictionaries.test.ts src/features/calculations/pages/CalculatorPage.test.tsx src/app/App.test.tsx && npm run typecheck && npm run lint`.
  Expected: all pass; `find src/docs -type f | sort` shows exactly 9 files under
  `en/general` and 9 under `fa/general`, no `calculators/` folder, no deleted
  meta files; `grep -rn "design-philosophy\|ai-usage\|calculator-overview\|docs.items.markets\|docs.items.filtering\b" src/i18n src/docs/registry.ts src/features/calculations/registry.ts`
  returns no matches (old test strings removed by T02 assertions).
- **Commit:** `refactor(docs): restructure guides around usage and terminology`

---

## Phase 2 — Guide content rewrite

### T03 — Position Calculator and Journal guides + formula-drift tests

- **Depends on:** T02.
- **Files:**
  - Rewrite `src/docs/{en,fa}/general/position-calculator.md` per spec content
    map section 3: input/result behavior, fallback order, formulas in LaTeX
    display blocks with symbol definitions, assumptions, worked example with
    exact numbers. Keep section heading `## What it does` in English (home
    HelpButton/App tests rely on it) and a parallel Persian heading.
  - Rewrite `src/docs/{en,fa}/general/journal.md` per spec content map section 4:
    field/validation behavior, dates, overview/list behavior, auto-close
    behavior and review outcomes, all formulas in LaTeX, stats/equity definitions
    and worked three-trade example with exact numbers; internal links to
    `/documentation/position-calculator` where relevant.
  - Create `src/docs/formulaDrift.test.ts` with calculator + journal blocks:
    import live `calculatePosition` from
    `@/features/calculations/logic/positionCalculator` and `calculateTradeMetrics`
    from `@/calculations/tradeMetrics`, `calculateJournalStats`/`buildEquityCurve`
    from `@/calculations/journalStats`. Mirror the spec examples (timestamps for
    Journal trades: opened at 0 and closed ascending, e.g. 2 days later):
    - Calculator input `{ risk: 500, accountSize: 10000, riskPercent: null, entryPrice: 100, targetPrice: 110, stopPrice: 95, feePercent: 0.1, leverage: null, maintenanceMarginPercent: 0.5, winRatePercent: 50 }`;
      assert direction long, distances 5/10 and 5%/10%, `rr ≈ 1.8845`,
      `recommendedRiskPercent ≈ 2.9335`, `recommendedRiskAmount ≈ 293.35`,
      `riskAmount === 500`, `riskSource === 'input'`,
      `unitSize ≈ 96.2464`, `notional ≈ 9624.64`,
      `maximumLeverage === 15`, `requiredMargin ≈ 641.64`,
      `requiredMarginPercent ≈ 6.42`, `pnl ≈ 942.25`,
      `liquidationDistancePercent ≈ 6.1667`, `liquidationPrice ≈ 93.83`,
      `liquidationBeforeStop === false`,
      `breakEvenWinRatePercent ≈ 34.67`, `expectancyR ≈ 0.4423`.
    - Journal trades A/B/C exactly as spec; assert trade metric fields, includeFees
      on/off difference for Trade A (risk 52/R 1.3077 vs risk 40/R 1.70),
      `calculateJournalStats` outputs (closed 3, wins 1, losses 1, breakEven 1,
      netPnl 43, grossProfit 68, grossLoss 25, profitFactor 2.72, winRate
      33.3333, averageWin 68, averageLoss −25, averageR 0.102564, best 68,
      worst −25) and `buildEquityCurve` cumulative values `[68, 43, 43]`.
    - Read both locale guides and assert the key worked-example tokens appear in
      both: calculator `641.64`, `1.88R`, `15×`, `96.2464`, `942.25`, `93.83`,
      `34.67%`, `0.44R`; journal `1.31`, `1.70`, `2.72`, `33.3%`, `0.10`, `68`,
      `25`, `43` (use these exact rounded formattings in both documents; test
      math values with closeTo as above).
  - Update `src/docs/content.test.ts` calculator/journal block:
    assert new behavior/formula facts (`one-eighth Kelly`, `highest multiple of
    5`, `20%`, `per side`, `Include fees in risk`, `auto-closed`, gap/stale/
    conflict review mentions in Journal auto-close text, etc.), assert old
    removed phrases (`ROI on margin`, interval internals) absent.
- **Verification:** run
  `npx vitest run src/docs/formulaDrift.test.ts src/docs/content.test.ts src/docs/registry.test.ts && npm run typecheck && npm run lint`.
  Expected: all pass. Spot-check `grep -n '\$\$' src/docs/en/general/position-calculator.md src/docs/en/general/journal.md`
  shows display math blocks in both guides and matching blocks in `fa`.
- **Commit:** `docs(guides): rewrite position calculator and journal with formulas`

### T04 — Portfolio and Data & Backups guides + portfolio drift tests

- **Depends on:** T03.
- **Files:**
  - Rewrite `src/docs/{en,fa}/general/portfolio.md` per spec content map section
    5: asset fields/validation, auto/manual pricing/effective price/stale behavior
    (no minute thresholds), views/stats/filters links, formulas in LaTeX and the
    three-holding worked example with exact numbers.
  - Rewrite `src/docs/{en,fa}/general/data-and-backups.md` per spec content map
    section 9 in plain behavior language: local data/privacy; export behavior
    and what is/isn't included (no schema/JSON dumps); Merge/Replace/onboarding
    restore semantics; local CoinGecko key stays local and is never in backups
    (actual behavior; not cleared by restore, cleared by reset); sample data
    lifecycle and undo; factory reset behavior. No internal names (`IndexedDB`,
    `Dexie`, `schemaVersion`, `isSample`, `alertDedupe`, native snapshot/queue
    terms).
  - Extend `src/docs/formulaDrift.test.ts` with portfolio block:
    import `calculateAssetMetrics`, `calculatePortfolioTotals`, `buildAllocation`
    from `@/calculations/portfolioMetrics`; test BTC/ETH/SOL inputs and assert
    per-asset costs/values/PnL/percent, totals (cost 35000, value 39000, pnl
    4000, pnlPercent 11.4286, assets 3), allocation shares/order; assert both
    guides contain `16.67%`, `89.74%`, `7.69%`, `2.56%`, `39,000`, `11.43%`.
  - Update `src/docs/content.test.ts` portfolio/data block: replace old
    schema/JSON/internal assertions with plain behavior facts (`effective price`,
    `valued at cost`, `stale`, `Merge`, `Replace`, `CoinGecko`, `sample data`,
    `reset`, and that backups exclude the key/caches/device-local state and
    restore keeps the local key); assert forbidden internals absent from both
    guides.
- **Verification:** run
  `npx vitest run src/docs/formulaDrift.test.ts src/docs/content.test.ts src/docs/registry.test.ts && npm run typecheck && npm run lint`.
  Expected: all pass; both locale files contain LaTeX formula blocks and worked
  numbers; no `schemaVersion`, `IndexedDB`, `Dexie`, `isSample`, `alertDedupe`,
  `background-snapshot`, `background-events`, or `/alerts/overview` tokens in
  either guide.
- **Commit:** `docs(guides): rewrite portfolio and data backup guides`

### T05 — Getting Started and Markets & Symbols guides

- **Depends on:** T04.
- **Files:**
  - Rewrite `src/docs/{en,fa}/general/getting-started.md` per spec content map
    section 1: what ClyTrade is, typical session, five-step first-run setup and
    Skip/Run setup again/reset behavior, layout/navigation, Data Controls
    pointer, clickable next-guide links. No deleted meta content (no platform
    install matrix, language/RTL tutorial, themes/glass tutorial, AI/design
    essay). English headings include `## What ClyTrade is`.
  - Rewrite `src/docs/{en,fa}/general/markets-and-symbols.md` per spec content
    map section 7: nine market choices including Unspecified, default market,
    symbol mapping behaviors, crypto-only automatic pricing, manual prices for
    other markets, Auto provider order and pinned-provider error behavior, no
    budgets/quotas/per-tab internals.
  - Update `src/features/docs/pages/DocPage.test.tsx`: wrap render in
    `MemoryRouter` (rewritten guides now contain internal links), assert the new
    Getting Started body heading `What ClyTrade is` and no `.glass-panel`;
    update unknown-slug expectation unchanged.
  - Update `src/app/App.test.tsx`: replace any `The idea` text expectation with
    `What ClyTrade is`; keep `Open guide` and home `Start here` routes.
  - Update `src/docs/content.test.ts` getting-started/markets blocks: assert
    `five-step`, `Skip setup`, `Run setup again`, `What ClyTrade is`, clickable
    guide links; assert the nine market labels in the markets guide and absence
    of `per tab` / `not shared across tabs` / budget internals.
- **Verification:** run
  `npx vitest run src/docs/content.test.ts src/features/docs/pages/DocPage.test.tsx src/app/App.test.tsx && npm run typecheck && npm run lint`.
  Expected: all pass; getting-started guide contains no `Themes`, `Language &
  Direction`, `AI Usage`, `Platforms & Releases`, `Design Philosophy`, or
  `M-39`/`H-12` content.
- **Commit:** `docs(guides): rewrite getting started and markets guides`

### T06 — Alerts and Filtering & Stats guides

- **Depends on:** T05.
- **Files:**
  - Rewrite `src/docs/{en,fa}/general/alerts.md` per spec content map section 6:
    page/status/Activity behavior, price rules (Above/Below/Crossing/Range
    semantics/validation), percent rules (validation limits, formula in LaTeX,
    reference reset on fire), repeat modes and numeric validation limits, notes
    snapshots, trade alerts/auto-close/review kinds (gap/stale/conflict),
    stale/status labels, refresh cooldown, provider Auto/pinned behavior,
    foreground notifications vs background monitoring per platform, review/dedupe
    user-visible behavior, confirmation flows. No budgets/quotas/cadence minutes/
    snapshot/queue/route/internal names.
  - Rewrite `src/docs/{en,fa}/general/filtering-and-stats.md` per spec content
    map section 8: Filters button/sheet behavior, section auto-open/toggle rules,
    page-local reset, Clear all, two inline exceptions, AND/OR/range/outcome/
    presence semantics, search fields, duration days decimals, Journal vs
    Portfolio scope tables, Stats closed-trades/time-range/filter scope and
    unfiltered-overview baseline; links to Journal/Portfolio.
  - Update `src/docs/content.test.ts` alerts/filtering blocks: assert
    `single-column`, `Needs review`, `Stale · last known`, `inbox`, review kinds,
    percent limit/cooldown limits, window labels; assert absence of
    `background-snapshot.json`, `per browser tab`, `not shared across tabs`,
    `/alerts/overview`, `Windows Settings`? keep Windows Settings permission
    guidance if documented; assert Persian alerts guide uses `تارگت`/`حد ضرر`
    and not `استاپ`.
- **Verification:** run
  `npx vitest run src/docs/content.test.ts src/docs/registry.test.ts src/features/alerts/pages/AlertsPage.test.tsx && npm run typecheck && npm run lint`.
  Expected: all pass; no forbidden internals in alerts/filtering guides.
- **Commit:** `docs(guides): rewrite alerts and filtering guides`

---

## Phase 3 — References, guards and final verification

### T07 — README/AGENTS cleanup, parity guards and project verification

- **Depends on:** T06.
- **Files:**
  - `README.md`: remove the sentence "The same statement, with more detail, is in
    the app under **Documentation → AI Usage**." from AI-assisted development;
    update the Documentation section to say the in-app Documentation tab holds
    nine usage/formula guides in English and Persian with source in
    `src/docs/**`. Keep v0.13.2 status/download/What's new lines untouched.
  - `AGENTS.md`: replace the `language.md` read-before-changing instruction with
    standalone Persian behavior notes (Latin digits, Gregorian dates with
    Persian labels, LTR charts, RTL layout, `dir="ltr"`/bidi isolation for
    numeric inputs, native date input picker locale limitation, en/fa dictionary
    completeness); replace "See Themes doc" with a standalone
    pointer to `src/theme/contrast.test.ts` + README limitations; update docs
    architecture/conventions sections: flat
    `src/docs/{en,fa}/general/<slug>.md`, nine guides/groups, KaTeX/remark-math
    display math LTR, React Router internal links, concise plain-behavior usage +
    formulas with rationale only when needed, deleted meta guides remain absent.
  - `scripts/a11y-config.mjs`: change the documentation guide route from
    `/documentation/getting-started` to `/documentation/position-calculator`
    (label `documentation guide`) so math/links are in the accessibility matrix.
    Verify `scripts/mockups.mjs` `/documentation/getting-started` stays valid;
    no screenshot route changes needed.
  - `src/docs/registry.test.ts`: add assertions that `DOCS` has the exact nine
    slugs in order; for every slug en/fa bodies are non-empty, distinct, have
    matching heading counts (`/^#{1,6}\s/gm`) and matching display-math `$$`
    counts; every root-relative `/documentation/<slug>` link in any en/fa guide
    targets a registered slug.
  - `src/docs/content.test.ts`: final targeted assertions across all nine guides
    plus a sweep asserting none of the forbidden internal tokens
    (`IndexedDB`, `Dexie`, `schemaVersion`, `alertDedupe`, `isSample`,
    `background-snapshot.json`, `background-events.json`, `/alerts/overview`,
    `M-39`, `H-12`, `--app-`) appear in any guide; assert deleted
    guide files do not exist; keep README v0.13.2 assertions intact (release
    wrapup will update them later).
  - `src/docs/formulaDrift.test.ts`: ensure all three worked-example blocks are
    present and passing after final edits.
- **Verification:** run all from repo root with Node 22:
  - `npm run lint && npm run typecheck && npm test && npm run build && npm run format:check`
    — expected: lint/typecheck clean, full test suite green (new drift/content/
    parity tests included), production build emits KaTeX assets, formatting
    clean.
  - `grep -rn "design-philosophy\|ai-usage\|calculator-overview\|documentation/markets\|documentation/filtering\|Themes doc\|language.md\|AI Usage" README.md AGENTS.md src scripts --include="*.md" --include="*.ts" --include="*.tsx" --include="*.mjs"`
    — expected: no tracked references except intentionally in tests asserting
    absence/undefined (plan allows those); fix all dead references.
  - If the existing dev server is running, open
    `http://127.0.0.1:7401/#/documentation/position-calculator` (do not stop the
    server): formulas render typeset in en and fa, display math is LTR and
    scrollable on narrow widths, an internal guide link navigates in the same
    tab, Home shows the featured Getting Started card plus 8 grouped cards.
  - `git diff --name-only | grep '^src/calculations/'` — expected: no output.
- **Commit:** `docs: update references and guard rewritten guides`

---

## Traceability matrix

| Spec success criterion | Tasks |
| --- | --- |
| 1 Nine guides/order/files | T02, T07 |
| 2 Meta pages deleted/no carryover | T02, T05, T07 |
| 3 Concise usage+formulas, plain behavior | T03–T07 |
| 4 Formulas + worked examples match live math | T03, T04, T07 |
| 5 Math rendering/KaTeX/LTR/precache | T01, T07 |
| 6 Same-tab internal links/external new-tab | T01, T05, T07 |
| 7 Layout kept + exact metadata copy | T02, T05 |
| 8 Persian parity/terms/structure | T02–T07 |
| 9 Tests/content+drift/a11y config/all green | T03, T04, T05, T06, T07 |
| 10 README/AGENTS cleanup/no dead refs | T07 |
| 11 No protected/app behavior changes | all tasks + T07 diff check |
| 12 No release/remote/Docket actions | all tasks (verification excludes push/tag) |

## Risks + rollback

- **KaTeX CSS/RTL:** unlayered KaTeX styles can fight Tailwind; scope LTR/
  overflow through renderer attributes/classes and verify tests + build. Fix
  renderer/CSS; do not drop math rendering or widen a11y exclusions.
- **KaTeX assets offline/PWA:** verify build emits fonts/CSS and Workbox
  precaches them; if precache misses fonts, adjust existing workbox glob (already
  includes woff2/css) rather than adding a parallel caching layer.
- **Content sweep failures:** keep content tests behavioral/keyword-based and
  formatted example tokens minimal; fix missing docs or test expectations rather
  than loosening structural parity guards.
- **Old slug links/bookmarks:** intentionally no redirects; wildcard sends old
  paths to Calculations. No data migration needed.
- **Rollback:** each task is one docs/renderer commit; revert in reverse order.
  No schema, data, native or release state changes involved.

## Open questions

None.
