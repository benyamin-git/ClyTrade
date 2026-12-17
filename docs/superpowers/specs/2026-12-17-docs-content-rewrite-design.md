# ClyTrade 0.13.3 Documentation Content Rewrite — Design Spec

**Status:** Final
**Date:** 2026-12-17
**Issue:** Docket `clytrade` #33 (stays open; settlement is out of scope)
**Roadmap:** `docs/roadmap-0.13.md` §0.13.3
**Baseline:** `f9bb1b3` (`docs: refresh v0.13.2 release docs and roadmap`)

## Objective / why

Rewrite the in-app documentation so traders with different styles and
vocabulary can understand how ClyTrade is used and verify every derived number.
Replace the current feature-tour / engineering-note mix with nine job-oriented
reference guides, complete in English and Persian: a cross-style glossary,
rendered formulas, clickable cross-guide links and worked numeric examples.
Delete the five pages that do not serve that goal (Design Philosophy, AI Usage,
Platforms & Releases, Themes, Language) without carrying their content into the
in-app docs. This plan stops before implementation and release: no application
behaviour changes beyond documentation rendering/navigation, no version bump,
tag, GitHub release, Pages deploy or Docket mutation.

## Success criteria / definition of done

1. `DOCS` registers exactly nine guides in the approved order/groups with the
   approved titles and slugs; every body lives at
   `src/docs/{en,fa}/general/<slug>.md` (no `calculators/` directory).
2. The five deleted meta guides have no English or Persian markdown files, no
   `docs.items.*` keys in either dictionary and no content carried into the
   remaining in-app guides (no install/platform summary, language/RTL tutorial,
   themes/glass tutorial, AI disclosure or design-philosophy essay).
3. Every guide is rewritten in concise reference style covering usage and the
   relevant formulas/assumptions, with rationale only where a behavior would
   otherwise surprise or affect trust. Technical depth is plain behavior only:
   no stale-guard minutes, request budgets/quotas, backup schema numbers, JSON
   shape dumps, IndexedDB/Dexie names, snapshot/queue file or protocol details,
   CSS tokens, route paths or diagnostic internals. User-facing validation
   limits and formula constants stay.
4. The Position Calculator, Journal and Portfolio guides include complete
   formulas in rendered math and at least one fully worked numeric example each,
   and every documented example output matches the live calculation functions
   (verified by formula-drift tests and content checks in both locales).
5. `Markdown` renders inline/display math through `remark-math` +
   `rehype-katex` + `katex`, keeps display math left-to-right inside RTL
   documents and scrollable when wide; the production build bundles KaTeX CSS
   and fonts locally and the PWA precache includes the `.woff2` assets.
6. Cross-guide links rendered from Markdown navigate inside the app in the same
   tab through React Router; external links keep new-tab behavior with
   `noopener noreferrer`.
7. Documentation Home keeps its current layout — featured Getting Started card
   plus grouped card grid — with the exact fresh English/Persian metadata in
   this spec; doc pages stay plain scrollable Markdown with the existing subtab
   bar.
8. Every registered guide ships a complete, structurally parallel Persian
   translation using established Persian trading terms with the English term in
   parentheses on first mention. Registry tests assert non-empty, distinct
   bodies, matching heading counts and matching display-math block counts.
9. `src/docs/content.test.ts` and a new formula-drift test cover the new content
   and worked examples; registry, DocsHomePage, DocPage, App, calculator and
   dictionary tests are updated; `scripts/a11y-config.mjs` audits a formula guide
   route. `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and
   `npm run format:check` pass.
10. README and AGENTS.md no longer reference deleted guides (the README AI
    pointer is removed; AGENTS carries standalone Persian/theme-limit notes and
    the new documentation rules). No dead old-slug references remain in tracked
    source, tests or scripts.
11. `src/calculations/**` is untouched; no app behavior changes beyond the
    Markdown renderer and Documentation metadata/navigation.
12. No release or remote mutation: no version bump, CHANGELOG release entry,
    tag, GitHub release/upload, Pages deployment, push or Docket settlement.

## Scope

### In scope

- English and Persian guide bodies: nine files per locale.
- Documentation registry, i18n metadata/title/summary/group/featured copy, docs
  Home/DocPage navigation integration and affected tests/configs.
- Markdown renderer math rendering and in-app link handling, plus dependencies
  and KaTeX asset bundling.
- README/AGENTS stale-reference cleanup and documentation-rule updates.
- Targeted content tests, formula-drift tests, registry/parity tests and a11y
  route config update.

### Non-goals (explicitly out)

- Any change to calculations, data models, repositories, alerts/market logic,
  onboarding, layout, themes, settings or Settings/Welcome copy.
- Keeping any content from Design Philosophy, AI Usage, Platforms & Releases,
  Themes or Language in the in-app docs.
- Old documentation slug redirects/aliases. Renamed/removed slugs are absent
  routes and fall through the existing wildcard redirect to Calculations.
- Version bump, release notes/CHANGELOG entry, tag, draft/published GitHub
  release, Pages deployment, Docket settle/reopen/edit or push.
- Adding screenshots/images to guides; no doc screenshots exist in the capture
  scripts.
- Regenerating screenshots unless implementation discovers a captured page
  visually changed (none are expected).
- Documenting unused pure calculation modules (`averageEntry`, `feesPnl`,
  `liquidationPrice`, `marginLeverage`, `positionSize`, `riskReward`,
  `spotFutures`) that have no UI; docs cover the live calculator and live
  journal/portfolio math only.

## Global constraints (copied verbatim into the plan)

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

## Decision log

| #   | Decision                                                                                                                                                                                                                 | Rationale / source                                                  | Status  | Source           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | ------- | ---------------- |
| D1  | Plan directly without a `/mockup` pass (documentation content/IA rewrite; approved 0.13.2 layout stays).                                                                                                                  | User answer; docs render in existing approved tab UI.               | decided | user             |
| D2  | Write and commit a spec + implementation plan for 0.13.3.                                                                                                                                                                | User answer.                                                        | decided | user             |
| D3  | Primary outcome: guides explain usage and exact verifiable math so traders of different styles can verify the app's numbers.                                                                                             | User answer "Usage + verifiable math".                              | decided | user             |
| D4  | Use one consistent ClyTrade term per concept with cross-style synonyms and a glossary.                                                                                                                                  | User answer.                                                        | decided | user             |
| D5  | Restructure docs around user jobs rather than the old feature list.                                                                                                                                                      | User answer.                                                        | decided | user             |
| D6  | Delete Design Philosophy, AI Usage, Platforms & Releases, Themes and Language pages completely; carry none of their content into in-app docs.                                                                           | User answer "get rid of them / remove completely".                 | decided | user             |
| D7  | Final set: nine guides in Start here (Getting Started, Trading Concepts & Terminology), Trading tools (Position Calculator, Journal, Portfolio, Alerts), Reference (Markets & Symbols, Filtering & Stats, Data & Backups) with approved titles and slugs. | User approved proposed names. | decided | user |
| D8  | Flat file layout `src/docs/{en,fa}/general/<slug>.md`; slug = filename; remove `calculators/` folder and special slug prefix.                                                                                            | User answer.                                                        | decided | user             |
| D9  | Rename slugs to match titles (`getting-started`, `trading-concepts-and-terminology`, `position-calculator`, `journal`, `portfolio`, `alerts`, `markets-and-symbols`, `filtering-and-stats`, `data-and-backups`); no old-slug redirects. | User answers + redirect answer.                                    | decided | user             |
| D10 | Docs tab UI layout remains unchanged (featured Getting Started card + grouped card grid; plain scrollable doc pages; current subtab bar); update metadata/featured copy only.                                            | User answer.                                                        | decided | user             |
| D11 | Draft fresh concise metadata copy (titles, one-line summaries, group labels, featured promo) in English and Persian; exact strings live in this spec.                                                                    | User answer + approved copy in Architecture.                        | decided | user             |
| D12 | Technical depth: plain behavior only — no internal thresholds, budgets/quotas, schema numbers, protocol/file names, CSS tokens, routes or diagnostics.                                                                   | User answer.                                                        | decided | user             |
| D13 | Keep user-facing form validation limits (cooldown 15–1440 min default 60, percent <100 for down/either and ≤1000, quantity >0, stop/target side rules, etc.).                                                           | User answer.                                                        | decided | user             |
| D14 | Formula-heavy guides (Position Calculator, Journal, Portfolio) each include a complete formula section and a worked numeric example.                                                                                    | User answer.                                                        | decided | user             |
| D15 | Terminology guide is a cross-style glossary (~20–25 core concepts across futures, spot and generic styles) mapping synonyms to ClyTrade terms and where they live in the app.                                          | User answer.                                                        | decided | user             |
| D16 | Persian guides use established Persian trading vocabulary (e.g. تارگت، حد ضرر، مارجین، اهرم، لیکویید شدن) with the English term in parentheses on first mention.                                                        | User answer.                                                        | decided | user             |
| D17 | Concise reference voice: short headed sections, direct "you" instructions, no marketing/filler; ~1–3 screens per guide unless formulas/examples need more.                                                              | User answer.                                                        | decided | user             |
| D18 | Rationale only as short notes where behavior is surprising or trust-related; no "why it works" engineering essays.                                                                                                     | User answer.                                                        | decided | user             |
| D19 | Add `remark-math@^6.0.0`, `rehype-katex@^7.0.1`, `katex@^0.19.1`; render inline/display math through KaTeX; keep display math LTR and scrollable; bundle CSS/fonts locally.                                               | User answer + npm versions checked 2026-12-17.                     | decided | user             |
| D20 | Cross-guide links are clickable in-app React Router links navigating in the same tab; external links stay new-tab with `noopener noreferrer`.                                                                           | User answer.                                                        | decided | user             |
| D21 | Tests: rewrite targeted content assertions, keep structural/registry tests, add formula-drift tests and update docs-dependent UI/config tests.                                                                          | User answer.                                                        | decided | user             |
| D22 | Formula-drift tests mirror worked-example inputs, call existing live calculation functions to assert outputs, and content tests assert key outputs appear in both en/fa guides.                                             | User answer.                                                        | decided | user             |
| D23 | If docs disagree with code, document actual shipped behavior and report the finding; never change protected calculations in this work.                                                                                   | User answer.                                                        | decided | user             |
| D24 | Scope touches docs content, registry/i18n metadata, tests/config, Markdown renderer and the listed deps, README/AGENTS. No other app behavior changes.                                                                   | User answer.                                                        | decided | user             |
| D25 | Update README/AGENTS stale references: drop README's in-app AI Usage pointer; replace AGENTS Language/Themes doc pointers and old "explain the why" doc rule with standalone notes/new rules.                          | User answer.                                                        | decided | user             |
| D26 | Plan stops before version bump, CHANGELOG/release notes, tag, release publish, Pages deploy, push and Docket settlement.                                                                                                | User answer.                                                        | decided | user             |

## Architecture

### Guide table and files

| Order | Group        | Slug                             | Title (en / fa)                                                     | File (both locales)                                |
| ----- | ------------ | -------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------- |
| 1     | Start here   | `getting-started`                | Getting Started / شروع کار                                          | `general/getting-started.md`                        |
| 2     | Start here   | `trading-concepts-and-terminology` | Trading Concepts & Terminology / مفاهیم و اصطلاحات معاملاتی       | `general/trading-concepts-and-terminology.md`       |
| 3     | Trading tools | `position-calculator`           | Position Calculator / ماشین‌حساب موقعیت                             | `general/position-calculator.md`                    |
| 4     | Trading tools | `journal`                        | Journal / ژورنال                                                    | `general/journal.md`                               |
| 5     | Trading tools | `portfolio`                      | Portfolio / سبد سرمایه                                              | `general/portfolio.md`                             |
| 6     | Trading tools | `alerts`                         | Alerts / هشدارها                                                    | `general/alerts.md`                                |
| 7     | Reference    | `markets-and-symbols`            | Markets & Symbols / بازارها و نمادها                                | `general/markets-and-symbols.md`                   |
| 8     | Reference    | `filtering-and-stats`            | Filtering & Stats / فیلتر کردن و آمار                               | `general/filtering-and-stats.md`                   |
| 9     | Reference    | `data-and-backups`               | Data & Backups / داده و پشتیبان‌گیری                                  | `general/data-and-backups.md`                      |

Deleted files (both locales): `general/design-philosophy.md`,
`general/ai-usage.md`, `general/releases.md`, `general/themes.md`,
`general/language.md`, and the moved `calculators/overview.md`.

### Registry, navigation and metadata

- `src/docs/registry.ts`: replace the folder-prefix `slugFromPath` with
  filename-only slug extraction; `DOCS` lists the nine entries in table order
  with group keys `docs.groups.start`, `docs.groups.trading`,
  `docs.groups.reference` and item keys `docs.items.<slug>.title`/`.summary`.
- `src/navigation/tabs.ts` needs no structural change: Home stays
  `/documentation/home` and subtabs are generated from `DOCS` (10 entries
  total, horizontally scrollable as today).
- `src/features/docs/pages/DocsHomePage.tsx` stays as shipped: featured
  `getting-started` card + grouped cards excluding the featured slug. With the
  approved groups, Start here displays only the Terminology card in the grid;
  Trading tools shows 4 cards; Reference shows 3.
- `src/features/calculations/registry.ts` sets `docSlug:
  'position-calculator'`; update its test. `HelpButton` already resolves the
  title from the registry.
- Renamed/deleted slugs are not registered and fall through the existing
  wildcard route to Calculations; no redirects.
- `src/i18n/en.ts` and `fa.ts` replace the whole `docs` section with exactly:

  | Key                                     | English                                                                          | Persian                                                                                      |
  | --------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
  | `docs.featured.title`                   | Start here                                                                        | از اینجا شروع کنید                                                                            |
  | `docs.featured.open`                    | Open guide                                                                        | باز کردن راهنما                                                                               |
  | `docs.featured.promo`                   | New to ClyTrade? Start with what the app is, a typical trading session, and how the tabs fit together. | تازه با ClyTrade آشنا شده‌اید؟ با این شروع کنید که اپ چیست، یک جلسهٔ معاملاتی معمول چگونه پیش می‌رود و بخش‌های اپ چگونه کنار هم قرار می‌گیرند. |
  | `docs.groups.start`                     | Start here                                                                        | از اینجا شروع کنید                                                                            |
  | `docs.groups.trading`                   | Trading tools                                                                     | ابزارهای معاملاتی                                                                             |
  | `docs.groups.reference`                 | Reference                                                                         | مرجع                                                                                          |
  | `docs.items.getting-started.title`      | Getting Started                                                                   | شروع کار                                                                                      |
  | `docs.items.getting-started.summary`    | What ClyTrade is, a typical trading session, and how the app is laid out.         | ClyTrade چیست، یک جلسهٔ معاملاتی معمول چگونه پیش می‌رود و اپ چگونه سازمان‌دهی شده است.          |
  | `docs.items.trading-concepts-and-terminology.title` | Trading Concepts & Terminology                                      | مفاهیم و اصطلاحات معاملاتی                                                                    |
  | `docs.items.trading-concepts-and-terminology.summary` | Core trading concepts, common synonyms across styles, and how they map to ClyTrade. | مفاهیم اصلی معاملاتی، مترادف‌های رایج در سبک‌های مختلف و معادل آن‌ها در ClyTrade.             |
  | `docs.items.position-calculator.title` | Position Calculator                                                               | ماشین‌حساب موقعیت                                                                             |
  | `docs.items.position-calculator.summary` | Inputs, results, assumptions and formulas for size, margin, R/R, PnL and liquidation. | ورودی‌ها، نتایج، فرض‌ها و فرمول‌های سایز، مارجین، R/R، سود و زیان و لیکویید شدن.              |
  | `docs.items.journal.title`              | Journal                                                                           | ژورنال                                                                                       |
  | `docs.items.journal.summary`            | Log futures and perp trades, validate levels, auto-close, and the metric formulas behind Stats. | ثبت معاملات فیوچرز و پرپ، اعتبارسنجی سطوح، بستن خودکار و فرمول‌های معیارها در آمار.          |
  | `docs.items.portfolio.title`            | Portfolio                                                                         | سبد سرمایه                                                                                    |
  | `docs.items.portfolio.summary`          | Track spot holdings, effective prices, cost basis, allocation and the formulas behind them. | پیگیری دارایی‌های اسپات، قیمت مؤثر، بهای تمام‌شده، تخصیص و فرمول‌های آن‌ها.                     |
  | `docs.items.alerts.title`               | Alerts                                                                            | هشدارها                                                                                       |
  | `docs.items.alerts.summary`             | Price and percent rules, trade targets and stops, auto-close, reviews and notifications. | قواعد قیمتی و درصدی، تارگت و حد ضرر معاملات، بستن خودکار، بازبینی‌ها و اعلان‌ها.               |
  | `docs.items.markets-and-symbols.title`  | Markets & Symbols                                                                 | بازارها و نمادها                                                                              |
  | `docs.items.markets-and-symbols.summary` | The nine markets, symbol mapping, and how automatic crypto prices work.          | نُه بازار، نگاشت نماد و نحوهٔ کار قیمت خودکار رمزارزها.                                       |
  | `docs.items.filtering-and-stats.title`  | Filtering & Stats                                                                 | فیلتر کردن و آمار                                                                             |
  | `docs.items.filtering-and-stats.summary` | How the Filters sheet combines conditions and which totals follow filters in each stats view. | نحوهٔ ترکیب شرط‌ها در برگهٔ فیلترها و اینکه در هر نمای آماری کدام مجموع‌ها از فیلترها پیروی می‌کنند. |
  | `docs.items.data-and-backups.title`     | Data & Backups                                                                    | داده و پشتیبان‌گیری                                                                           |
  | `docs.items.data-and-backups.summary`   | Where data lives, how backup export and import work, sample data and full reset.  | داده‌ها کجا ذخیره می‌شوند، پشتیبان‌گیری و بازیابی چگونه کار می‌کند، دادهٔ نمونه و بازنشانی کامل. |

  Remove the old `basics`/`features`/`calculators` group keys and all old item
  keys (`design-philosophy`, `ai-usage`, `releases`, `markets`, `filtering`,
  `themes`, `language`, `calculator-overview`). Update
  `src/i18n/dictionaries.test.ts` to check the renamed filtering key and the
  absence of removed meta keys.

### Markdown renderer (math + links)

- Add dependencies `remark-math`, `rehype-katex`, `katex` to `package.json` and
  lockfile. Import `katex/dist/katex.min.css` once from `src/main.tsx` so Vite
  emits hashed KaTeX CSS/font assets; Workbox's existing `**/*.{...,woff2,css}`
  glob precaches them.
- `src/ui/components/Markdown.tsx` keeps `Markdown({ children }: { children: string })`
  and composes `remarkPlugins={[remarkGfm, remarkMath]}`,
  `rehypePlugins={[rehypeKatex]}`.
- Anchor mapping: when `href` is a string starting with `/` but not `//`, render
  `react-router`'s `<Link to={href}>` with the existing link classes (same-tab
  navigation, no `target`); all other links keep the current `<a>` styling with
  `target="_blank" rel="noopener noreferrer"`.
- KaTeX DOM: add the minimal renderer override needed so elements with class
  `katex-display` (and `.katex`) carry `dir="ltr"` and wide display equations
  can scroll horizontally without breaking RTL paragraphs. Keep KaTeX's
  MathML/HTML output (default `htmlAndMathml`) and do not hide math from
  assistive tech.
- Tests in `src/ui/components/Markdown.test.tsx`: inline and display math render
  KaTeX output; display math has `dir="ltr"` inside an RTL wrapper; root-relative
  documentation link renders a same-tab anchor/router navigation without
  `target="_blank"`; external link still opens a new tab; existing GFM table,
  code block and duplicate-title tests keep passing. Wrap tests that render
  internal links in a `MemoryRouter`.

### Per-guide content map

All guides use `#` leading title (stripped by the renderer), `##` sections,
concise paragraphs/lists, GFM tables where dense, `$...$`/`$$...$$` LaTeX for
formulas and root-relative links like `[Journal](/documentation/journal)`.
Persian mirrors headings/section order, formulas and example values, with
Persian trading vocabulary and English term in parentheses on first mention.

1. **getting-started**
   - What ClyTrade is: local-first trading journal for futures/perp trades,
     spot portfolio tracker, price alerts and position calculator; no account,
     server or sync; optional live crypto price data; data stays on device.
   - Typical session: Calculations → place trade on exchange → log in Journal
     (futures/perp) or Portfolio (spot) → set Alerts.
   - First-run setup: five steps `Welcome → Appearance → Preferences → Data →
     Calculations`; language choice in Welcome; live-applying appearance and
     preference validation; Data choices (Start fresh / Keep current data /
     Load sample data / Import a backup, Merge vs Replace confirmation, applied
     only when **Finish setup** is pressed); **Skip setup** always available,
     keeps live changes, marks setup complete and lands on Calculations;
     **Run setup again** in Settings → Preferences → Setup overlays the app and
     returns to Preferences when closed; full reset clears completion and reopens
     setup, Replace restore does not.
   - Layout: six tabs (Journal, Portfolio, Alerts, Calculations, Documentation,
     Settings), hamburger navigation, subtab bar, Documentation Home guide cards,
     Settings → Data Controls for backups/samples/reset; pages scroll vertically
     and long lists/tables scroll in their own region.
   - Clickable next-guide links. No deleted meta content.

2. **trading-concepts-and-terminology**
   - Purpose: map different trading vocabularies to ClyTrade terms and where
     each term appears.
   - Cross-style glossary (~20–25 concepts) in compact tables (Term group |
     Concept | Also called | In ClyTrade), covering at least: trade/position and
     holding; long/short; entry price; exit price; stop/stop-loss; target/
     take-profit; size/quantity; notional; leverage; margin (initial/isolated);
     maintenance margin; liquidation; fees (total vs per side); funding (not a
     separate field — include in fees if you want it reflected); slippage/fill
     assumptions (not modeled; exact fills assumed); risk per trade/risk amount;
     R/R; R multiple; PnL (realized vs unrealized); cost basis/average cost;
     allocation; win rate; profit factor; average R vs expectancy; holding
     period; open risk.
   - Short notes: consistent terms used by app; open positions are not in closed
     performance stats; unrealized portfolio PnL is not realized profit; link to
     Position Calculator, Journal, Portfolio and Alerts for formulas.

3. **position-calculator**
   - What it does: one live calculator, results update as you type, hero shows
     R/R and required margin, result groups Position (notional, unit size),
     Levels (stop/target distance, liquidation distance/price), Edge (net PnL,
     break-even win rate, expectancy, recommended risk); no Calculate button;
     inputs survive tab navigation and reset on full reload; Clear restores
     current Preferences fee/maintenance defaults and leaves Risk blank.
   - Inputs table: Risk (amount optional), Entry price (required >0), Target
     price (optional), Stop price (optional), Fee per side % (blank hides
     fee-dependent results with hint), Leverage (blank = calculated maximum;
     manual wins and warns if liquidation would come before stop), Maintenance
     margin % (0–100), Win rate % (0–100, optional). Account size and risk per
     trade come from Preferences; currency is display-only.
   - Behavior: direction inferred from stop (below entry = long, above = short;
     if no stop, target decides: above = long, below = short); wrong-side levels
     invalid; risk fallback order typed Risk → Preferences risk per trade ×
     account size → one-eighth Kelly (win rate/expected R/R based); account-based
     results and % of account hidden without positive account size; blank fee
     hides size, margin, R/R, PnL, break-even, expectancy, recommended risk but
     keeps levels/leverage/liquidation; leverage blank uses maximum; manual
     leverage above max warns; recommended risk display is 1/8 Kelly and
     display-only; **Include fees in risk** preference affects Journal R, not
     this calculator.
   - Formulas in LaTeX display math with symbol definitions:
     `feePerSide`, `stopDistance`/`stopDistancePercent`,
     `targetDistance`/`targetDistancePercent`, `lossPerUnit`, `netRewardPerUnit`,
     `rr`, `kellyFraction`, `recommendedRiskPercent`, `riskAmount` fallback
     chain, `unitSize`, `notional`, `maximumSafeLeverage`/`maximumLeverage`,
     `leverageUsed`, `requiredMargin`, `requiredMarginPercent`, `pnl`,
     `liquidationDistancePercent`/`liquidationDistance`/`liquidationPrice`,
     `liquidationBeforeStop`, `breakEvenWinRatePercent`, `expectancyR`.
   - Assumptions: fees charged on notional at entry and exit; exact fills at
     stop/target (no slippage/funding); isolated-margin estimate with full
     position margin posted and no added collateral; exchange formulas differ;
     max leverage keeps 20% beyond stop and rounds down to multiple of 5;
     distances/percentages relative to entry; formulas needing missing inputs
     stay blank.
   - Worked example (account size $10,000 and no preference risk percent; Risk
     $500; Entry $100; Target $110; Stop $95; Fee per side 0.1%; Leverage blank;
     Maintenance margin 0.5%; Win rate 50%):
     - Long; stop distance $5 (5%), target distance $10 (10%);
     - loss per unit `5 + (100 + 95) × 0.001 = 5.195`; net reward per unit
       `10 − (100 + 110) × 0.001 = 9.79`; R/R `1.8845` (shown 1.88R);
     - Kelly `0.5 − 0.5 / 1.8845 = 0.2347`; recommended risk `2.9335%`
       (`$293.35`); retained `$500` risk because Risk is typed;
     - unit size `500 / 5.195 = 96.2464`; notional `$9,624.64`;
     - maximum leverage `15×` (`100 / (5 × 1.2 + 0.5) = 15.38 → 15`);
     - required margin `$641.64` (`6.42%` of account);
     - net PnL at target `$942.25`; liquidation distance `6.1667%`
       (`$6.17`), liquidation price `$93.83`;
     - break-even win rate `34.67%`; expectancy `0.44R`;
     - note: typing 20× leverage gives `4.5%` liquidation move (before the 5%
       stop) and triggers the warning.

4. **journal**
   - What it records: futures/perp trades with Symbol, Market (default from
     Preferences; choosing a mapped symbol while Unspecified records Crypto),
     Direction, Entry price >0, Size >0, Leverage ≥1, Fees (total absolute,
     ≥0), optional Stop/Target positive on correct side, Opened date required,
     Closed date + Exit price together (exit >0, closed date not before opened),
     Strategy, Notes, Tags (comma/Persian-comma separated, trimmed, empty
     dropped, deduped case-insensitively keeping first spelling). For a new
     trade, Entry price prefills from the live quote once mapped while the user
     has not typed it; typing wins. Symbol mapping picker always available;
     unambiguous symbols still show it; ambiguous symbols require a choice.
   - Dates: date-only fields; existing stored clock time is preserved when a
     date is edited. Tags/strategy/notes have no derived fields; metrics are
     always derived.
   - Overview/list: snapshot covers all trades regardless of filters (total
     trades, net PnL, win rate, average R, open risk with open-position count
     and open-without-stop count); win-rate hint shows `W · L · BE` without
     changing formula (wins ÷ closed); All/Open/Closed segmented narrows list
     only and shares filter sheet status; rows show target/stop when open,
     entry → exit/net PnL/R when closed; edit/delete actions with confirmation
     and error keeping sheet open.
   - Auto-close: toggle available only for open crypto trades with a mapping and
     at least one target/stop; otherwise disabled with reason and saved off;
     default from Preferences **Include auto-close for new trades**. Fresh live
     price required; one level hit closes at exact target/stop, records close
     time, adds `auto-closed` tag (`#auto-closed`) and appended localized note
     naming symbol, level, reason, market price and time. Both levels crossed in
     one refresh → stays open + gap review in Alerts; stale price → no close +
     stale review; changed/missing trade or invalid geometry → conflict review;
     closed trades remain fully editable (exit, close date, note; tag/note are a
     record, not a lock). Link Alerts.
   - Formulas with LaTeX and symbol table:
     `margin = entry × size / leverage`;
     `grossPnl = (exit − entry) × size × (long ? 1 : −1)`;
     `netPnl = grossPnl − fees`;
     `returnPercent = netPnl / margin × 100`;
     `riskAmount = |entry − stop| × size + (includeFees ? fees : 0)`;
     `rMultiple = netPnl / riskAmount`;
     `plannedRiskReward = |target − entry| / |entry − stop|`;
     `durationMs = max(0, closedAt − openedAt)`.
     Stats over closed trades only: wins netPnl > 0, losses < 0, break-even = 0;
     `winRate = wins / closed × 100`; `grossProfit` sum wins; `grossLoss` abs
     sum losses; `profitFactor = grossProfit / grossLoss` (none when no losses);
     `averageWin` / `averageLoss` means; `averageR = mean(R)` over closed trades
     with R; `bestTrade` / `worstTrade` max/min net PnL; equity curve is
     cumulative net PnL ordered by close time. **Include fees in risk** affects
     only the R-risk denominator/open risk (not net PnL/display currency).
   - Worked example (Include fees in risk on; opened/closed dates give durations
     as needed; closed trades):
     - Trade A long: entry 100, exit 108, size 10, leverage 5, fees 12, stop
       96, target 110 → margin 200, gross +80, net +68, return +34%, risk 52,
       R 1.3077 (≈1.31), planned R/R 2.5. With preference off: risk 40, R 1.70.
     - Trade B short: entry 100, exit 104, size 5, leverage 2, fees 5, stop
       104, target 90 → margin 250, gross −20, net −25, return −10%, risk 25,
       R −1, planned R/R 2.5.
     - Trade C long break-even: entry/exit 50, size 2, leverage 1, fees 0,
       stop 48, target 60 → margin 100, gross 0, net 0, return 0%, risk 4,
       R 0, planned R/R 5.
     - Stats: closed 3, wins 1, losses 1, break-even 1, net PnL +43,
       grossProfit 68, grossLoss 25, profitFactor 2.72, winRate 33.3%,
       averageWin 68, averageLoss −25, averageR 0.1026 (0.10), best 68,
       worst −25. Expectancy is not shown in Journal Stats (Calculator has
       expectancy).
   - Stats: equity curve leads; time ranges 7D/30D/90D/YTD/All choose inclusive
     calendar windows ending today (`7D` = today + previous 6 days; `30D` = 30
     days; `90D` = 90 days; YTD from Jan 1); Stats always analyzes closed trades;
     metric strip and charts follow filters including range; time range inline
     below filter row and in filter sheet; filters link.

5. **portfolio**
   - What it records: spot holdings with Symbol, Market (nine choices), Name,
     Quantity >0, Average cost ≥0 (required), Current price optional >0, Notes,
     symbol mapping, Automatic price toggle. Holdings ordered by effective value
     largest first; edit/delete with confirmation and error handling.
   - Auto/manual pricing: Automatic price is on by default for new holdings when
     market is Crypto or Unspecified, off otherwise; choosing a mapped symbol
     while market is Unspecified records Crypto and turns automatic pricing on;
     toggle always editable; only crypto has automatic prices; other markets
     stay manual. Manual price is never overwritten while automatic pricing is
     off. Fresh automatic quote becomes effective price; stale quote is not
     written, row shows stale marker/update time, and totals fall back to stored
     price; no price at all → valued at cost. (No stale threshold numbers.)
   - Views: summary totals (value, unrealized PnL/return, cost, asset count);
     Portfolio map (size=value, color=unrealized PnL, table alternative);
     Allocation bar/legend largest-first share/value/PnL; PnL by asset chart;
     stats/views follow filters; link Filtering & Stats.
   - Formulas with LaTeX/symbols:
     `price = currentPrice ?? averageCost`;
     `cost = quantity × averageCost`;
     `value = quantity × price`;
     `pnl = value − cost`;
     `pnlPercent = cost === 0 ? null : pnl / cost × 100`;
     totals sum cost/value, `pnl = value − cost`,
     `pnlPercent = cost === 0 ? null : pnl / cost × 100`;
     `sharePercent = value / Σ value × 100` for assets with value > 0 (skipped
     when non-positive; shares may not total exactly 100 due to rounding).
   - Worked example:
     - BTC: 0.5 @ average cost 60,000, price 70,000 → cost 30,000, value
       35,000, PnL +5,000 (+16.67%), share 89.74%.
     - ETH: 2 @ average cost 2,000, price 1,500 → cost 4,000, value 3,000,
       PnL −1,000 (−25.00%), share 7.69%.
     - SOL: 10 @ average cost 100, no price → valued at cost: cost 1,000,
       value 1,000, PnL 0 (0.00%), share 2.56%.
     - Totals: cost 35,000, value 39,000, PnL +4,000 (+11.43%), assets 3.

6. **alerts**
   - Page: compact Price status line opens details sheet (status strip, **Alert
     notifications (while app is open)**, **Background monitoring**); active
     rules as single-column list; Activity timeline (history pruned to recent
     events; clear history asks confirmation; mark all read; filters by status
     scope and event type; opens on Needs review when review items exist else
     All; initial choice not forced again).
   - Rules: New alert kind Price or Percent; symbol/all provider mapping picker;
     price modes Above/Below/Crossing/Range (range low < high, both >0; outside
     range fires; crossing needs a prior observed price to cross; above/below
     threshold comparisons); percent rules: percent >0, ≤1000, direction
     Up/Down/Either, Down/Either require <100%; reference price current quote at
     creation or existing stored reference on unchanged edit; change =
     `(price − reference) / reference × 100`; Up fires at change ≥ percent,
     Down at ≤ −percent, Either at |change| ≥ percent; when the rule fires its
     reference resets to the firing price.
   - Repeat: Once (pauses rule after firing; resume manually), Cross-back (waits
     until condition clears before firing again), Cooldown (15–1440 minutes,
     default 60; fires again once cooldown elapsed while condition holds).
     Validate required fields/messages.
   - Notes: saved on rule show on active rows; snapshotted into created events
     and shown in history/review cards and grouped notifications; editing the
     rule keeps its note. An event that is dismissed or deleted is not
     immediately recreated from the same unchanged trade/rule/price; it can
     appear again after trade/rule levels change. Rule pause/resume/edit/delete
     confirmations; deleting a trade alert clears target+stop while keeping the
     open trade after confirmation.
   - Trade alerts & auto-close: open crypto mapped non-sample trades with at
     least one target/stop appear as trade rows; target/stop hit events with
     long crossing upward target/downward stop and short reversed; auto-close
     rules repeated concisely linking Journal; review kinds:
     gap (both levels crossed in one refresh → stays open, choose close at
     target/stop or edit trade; copy notes trade may have changed), stale
     (stale quote never fires/closes; stale rule/trade review with Refresh
     price action, loading, refresh success/fail/cooldown feedback), conflict
     (background hit no longer matches current trade/rule → edit or dismiss;
     background only for matching open trade/rule). Review hero explains events
     held for review; empty state; per-event delete confirmation; review cards
     explain whether about trade or rule.
   - Status/quotes: stale cache older than trust is labeled **Stale · last
     known**, distance hidden; status line/strip show live/cache/stale/no active
     checks/provider error, source, active provider, last success and unmapped
     count; error states surfaced; provider choice Auto (tries Binance then
     CoinGecko) or pinned provider (error shown, no silent fallback); manual
     refresh has a temporary cooldown shown in UI; monthly CoinGecko usage
     visible in details without quota numbers.
   - Notifications & background: foreground notifications permission action
     separate from background monitoring. Desktop browser: system notifications
     while open through browser permission and the browser's system notification
     support; failures show an in-app fallback message and alerts remain in
     Activity. Mobile browser/PWA: no OS notification controls; Activity/review
     is the in-app inbox while open. Windows/Android native: foreground/background
     system notifications grouped (up to five items + “+N more”), tap opens
     Alerts; denied permission copy points to right system/browser settings
     (Windows Settings → System → Notifications, Android/iOS system settings,
     desktop browser site settings). Background monitoring checks periodically
     while app closed (Windows tray-resident; Android periodic best-effort;
     unavailable in browser/iOS), enabling asks permission and saves only after
     background monitoring is ready; failure rolls back with error; separate
     foreground notification permission and background toggle per Preferences.
     No cadence minutes, budgets, quotas, snapshot/queue protocol, or internal
     dates/billing names.
   - **No** explicit worked example required, but include percent formula and
     range/crossing logic. Link Journal, Position Calculator, Markets & Symbols.

7. **markets-and-symbols**
   - Nine market choices: Crypto, Forex, Stocks, Futures, Commodities, Indices,
     Bonds, Options, Unspecified (a real choice, default for new records);
     shared across Journal, Portfolio and Filter sheets; default market from
     Preferences.
   - Symbol mapping: market symbol picker resolves Binance/CoinGecko candidates;
     ambiguous symbols require an explicit pick; mapping remains editable;
     choosing mapped symbol while market is Unspecified records Crypto and
     turns automatic pricing on; automatic mapping resolves missing crypto
     mappings when possible (explicit choice always wins; users can choose
     provider mapping).
   - Price sources: only crypto gets automatic prices; all other markets manual;
     providers are public APIs requested only while fetching prices; Auto tries
     Binance then CoinGecko; pinned provider shows error instead of switching;
     no cross-app sync. No budgets/quotas/request counts/per-tab internals.
   - Links to Journal, Portfolio, Alerts.

8. **filtering-and-stats**
   - Shared pattern: one Filters button above list/charts opens sheet; badge
     shows active group count; sheet controls sections (search, markets,
     direction, status, tags, strategies, dates, price/size, duration,
     performance, outcome, presence and stats time range); sections start
     collapsed, active sections auto-open first time then respect manual
     toggles; changes apply live; Done only closes; Clear all clears every
     filter (Stats restores default range); page-local state resets when leaving
     page; filtered empty state differs from truly empty and offers clear/action.
   - Inline exceptions: Journal Overview All/Open/Closed narrows list only and
     shares status with sheet; Journal Stats time range stays below filters and
     also in sheet; Overview snapshot always unfiltered baseline.
   - Combination semantics: sections AND; multiple values inside section OR;
     outcome single-select (Win/Loss/Break-even; blank = all); numeric ranges
     Min/Max blank is unbounded and unusable ranges disabled with hint; duration
     in days with decimals (`0.5` = 12 hours); search matches listed fields
     (Journal symbol/strategy/notes/tags; Portfolio symbol/name/notes); presence
     Any/Has/Missing for stop/target/notes/tags/price; tag/strategy options from
     current data.
   - Scope tables summarizing Journal vs Portfolio filters and which outputs
     follow filters: Journal Overview list follows list filters (status too),
     snapshot does not; Journal Stats always analyzes closed trades and its
     metrics/charts/equity curve follow filters + time range; Portfolio
     holdings/totals/map/allocation/PnL chart follow filters; time range windows
     inclusive calendar ending today (`7D` today + 6 previous, `30D`, `90D`,
     `YTD` from Jan 1, `All`); future dates excluded from ranges. Link Journal/
     Portfolio.

9. **data-and-backups**
   - Where data lives: all local on device; no account/server/cloud sync; data
     cleared by uninstalling/browser storage clearing; optional price requests
     contact Binance/CoinGecko only while fetching; optional CoinGecko Demo key
     stored locally masked in Preferences, never exported, sent as header only to
     CoinGecko.
   - Export: Settings → Data Controls → **Export backup** creates one backup
     file capturing trades, holdings, preferences/settings (including interface
     language), alert rules and alert history, and appearance (theme, accent,
     font, glass); on iPhone/iPad share sheet, elsewhere download; Data
     Controls shows last backup time and a gentle reminder if never/recently not
     exported; last backup time is device-local only.
   - What is not backed up: CoinGecko key, price cache and provider symbol
     lists (rebuilt), background-monitoring state specific to this install, and
     device-local settings (last backup time, onboarding completion). Key is
     never included in backups and stays local when importing/restoring; full
     reset clears it.
   - Restore: choose mode then file; validation rejects invalid/oversized/newer
     backups with localized error and no changes (no schema numbers/JSON shape).
     Merge: merges records by id (trades, assets, alert rules and alert
     history), keeps local preferences and appearance, imports records only.
     Replace: confirmation naming affected datasets, then replaces records,
     preferences/settings (restoring backup language) and appearance/theme
     settings; local-only settings/key remain. Onboarding restore: empty DB
     import acts as Replace and restores settings/appearance; existing data gets
     Merge (records only, local preference/appearance kept) or Replace after
     confirmation; import failure stays on Data step with error. Restore does
     not re-trigger onboarding. Older backups import with safe defaults; newer
     backups refused.
   - Sample data: load adds example trades/assets kept separate by backend flag
     (no visible sample tags; samples stay samples through edits); loading again
     refreshes only samples without touching your records; Remove sample data
     persistently deletes only samples; Undo action in Data Controls success and
     dismissible landing banner after onboarding Finish; samples excluded from
     alerts/background checks.
   - Factory reset: confirms; clears trades, assets, preferences/settings,
     appearance (theme/accent/font/glass), interface language choice, alert
     rules and history, caches, sample data, last-backup marker,
     background-monitoring state and onboarding completion; returns to first-run
     setup; no undo; Replace restore does not trigger reset.

### Stale-reference updates (README/AGENTS)

- README: remove "The same statement, with more detail, is in the app under
  **Documentation → AI Usage**."; keep the AI-assisted disclosure section.
  Update Documentation section to describe the nine usage/formula guides in
  English and Persian. Keep current v0.13.2 status/downloads/What's new unchanged
  until release wrapup.
- AGENTS.md:
  - Replace the `src/docs/en/general/language.md` instruction with standalone
    Persian behavior notes: Latin digits, Gregorian dates with Persian month
    labels, left-to-right charts, right-to-left layout, `dir="ltr"`/bidi
    isolation for numeric inputs, native date-picker locale limitation, en/fa
    dictionary completeness.
  - Replace "See Themes doc and `src/theme/contrast.test.ts`" with the
    standalone note pointing to `src/theme/contrast.test.ts` and README
    limitations.
  - Update documentation/navigation/design notes: flat
    `src/docs/{en,fa}/general/<slug>.md`, nine guides, groups Start here/Trading
    tools/Reference, rendered math via KaTeX/remark-math/rehype-katex with
    `dir="ltr"` display math, internal Markdown links via React Router, docs
    explain usage and formulas in plain behavior language with concise rationale
    only where needed; deleted meta guides remain absent.
  - Keep the existing docs/registry/invariant descriptions accurate.

### Planning research findings (document actual behavior; no code fixes)

- Old `data-and-backups` claimed Replace import clears the CoinGecko key. Actual
  `importBackup` preserves all `LOCAL_ONLY_SETTING_KEYS` for Replace and skips
  the local preferences row on Merge, so the key remains local in both; full
  factory reset clears it. New docs state the actual behavior; report to owner
  separately.
- Old `markets` called "nine markets" but listed eight; the ninth choice is
  Unspecified (with Crypto, Forex, Stocks, Futures, Commodities, Indices, Bonds,
  Options). New docs list all nine choices accurately.
- Pure modules `averageEntry`, `feesPnl`, `liquidationPrice`, `marginLeverage`,
  `positionSize`, `riskReward`, `spotFutures` are unused by the current UI; docs
  describe only the live `positionCalculator.ts` and live journal/portfolio
  metric modules.
- Old Journal docs implied Journal shows expectancy; Journal Stats shows
  average R only (Calculator shows expectancy). New Journal docs match the UI.
- Existing stale docs/test claims about thresholds/routes/protocol/tab budgets
  are omitted per plain-behavior rule, not silently replaced with new internals.

## Risks + rollback

- **KaTeX styling/RTL conflict:** KaTeX CSS is unlayered while app styles live in
  Tailwind layers; scope direction/overflow overrides to `.katex-display`/
  `.katex` via renderer attributes/classes and verify in RTL tests plus build.
  If bundling fails, fallback is not acceptable without user approval (math
  rendering is approved); fix bundling/CSS instead.
- **Accessibility of math/links:** KaTeX output keeps MathML; router links must
  keep visible focus styles and accessible names. Add a11y route coverage for
  the formula guide; if the existing matrix flags math-specific issues, fix
  renderer markup/CSS rather than widening the allowlist.
- **Test brittleness:** content tests assert behavior/formula tokens rather than
  long exact prose sentences; formula-drift tests assert calculation outputs
  with closeTo tolerances and doc text with a minimal set of stable numbers.
- **Old slug/user data risk:** no data migration involved; routes only. Users
  with old doc hash URLs land on the default Calculations route via wildcard.
- **Rollback:** documentation-only commits can be reverted cleanly; dependency
  additions revert with `package.json`/lockfile; no persistent data schema or
  user data changes.

## Dependencies / ordering

1. Markdown renderer dependencies/plumbing first (independent of content).
2. Registry/i18n/file layout restructure before content rewrites use new slugs.
3. Content rewrites + per-guide content/formula-drift tests progressively.
4. README/AGENTS stale-reference cleanup and final full verification last.
5. No native/Android work is involved; all verification is local web
   tests/build/lint/typecheck/format.

## Open questions

None. All decisions are `decided` by user answers above.
