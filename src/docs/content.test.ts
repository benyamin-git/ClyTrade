import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const GUIDE_SLUGS = [
  'trading-concepts-and-terminology',
  'calculations',
  'journal',
  'portfolio',
  'alerts',
  'other',
  'data-and-backups',
]
const FORBIDDEN_GUIDE_TOKENS = [
  'IndexedDB',
  'Dexie',
  'schemaVersion',
  'alertDedupe',
  'isSample',
  'background-snapshot.json',
  'background-events.json',
  '/alerts/overview',
  'M-39',
  'H-12',
  '--app-',
]
const REMOVED_GUIDE_FILES = [
  'general/design-philosophy.md',
  'general/ai-usage.md',
  'general/releases.md',
  'general/themes.md',
  'general/language.md',
  'general/getting-started.md',
  'general/position-calculator.md',
  'general/markets-and-symbols.md',
  'general/filtering-and-stats.md',
  'general/markets.md',
  'general/filtering.md',
  'calculators/overview.md',
]

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8')
}

describe('documentation content', () => {
  it('ships all seven guides without retired internals or meta pages', () => {
    for (const locale of ['en', 'fa']) {
      for (const slug of GUIDE_SLUGS) {
        const path = `src/docs/${locale}/general/${slug}.md`
        const body = read(path)
        expect(body.length, path).toBeGreaterThan(0)
        for (const token of FORBIDDEN_GUIDE_TOKENS) {
          expect(body, `${path} should not contain ${token}`).not.toContain(token)
        }
      }
      for (const removed of REMOVED_GUIDE_FILES) {
        const path = `src/docs/${locale}/${removed}`
        expect(existsSync(resolve(process.cwd(), path)), path).toBe(false)
      }
      const files = readdirSync(resolve(process.cwd(), `src/docs/${locale}/general`))
        .filter((name) => name.endsWith('.md'))
        .sort()
      expect(files).toEqual(GUIDE_SLUGS.map((slug) => `${slug}.md`).sort())
    }
    expect(read('CHANGELOG.md')).not.toContain('src/docs/en/general/ai-usage.md')
  })

  it('describes terminology as concise bullet lists without tables or usage notes', () => {
    const terminology = read('src/docs/en/general/trading-concepts-and-terminology.md')
    expect(terminology).toContain('stop-loss')
    expect(terminology).toContain('take-profit')
    expect(terminology).toContain('R multiple')
    expect(terminology).toContain('unrealized')
    expect(terminology).toMatch(/^- \*\*Trade\*\* — also called .+ — /m)
    expect(terminology).not.toMatch(/^\|/m)
    expect(terminology).not.toContain('Where to see it')
    expect(terminology).not.toContain('Using these terms in ClyTrade')

    const faTerminology = read('src/docs/fa/general/trading-concepts-and-terminology.md')
    expect(faTerminology).toContain('تارگت')
    expect(faTerminology).toContain('حد ضرر')
    expect(faTerminology).toMatch(/تارگت \([^)]*[A-Za-z][^)]*\)/)
    expect(faTerminology).not.toMatch(/^\|/m)
    expect(faTerminology).not.toContain('استفاده از این واژه‌ها در ClyTrade')
  })

  it('describes calculator behavior, inputs, results and assumptions', () => {
    const calculator = read('src/docs/en/general/calculations.md')
    expect(calculator).toContain('# Calculations')
    expect(calculator).toContain('one-eighth Kelly')
    expect(calculator).toContain('highest multiple of 5')
    expect(calculator).toContain('20%')
    expect(calculator).toContain('per side')
    expect(calculator).toContain('Maintenance margin')
    expect(calculator).toContain('feePerSide')
    expect(calculator).toContain('## Inputs')
    expect(calculator).toContain('## Results')
    expect(calculator).not.toContain('Direction and fallbacks')
    expect(calculator).not.toContain('Related guides')
    expect(calculator).not.toContain('Recommended risk is one-eighth Kelly and is display-only')
    expect(calculator).not.toMatch(/break-even win rate and expectancy/i)
    expect(calculator).not.toMatch(/refresh interval/i)

    const faCalculator = read('src/docs/fa/general/calculations.md')
    expect(faCalculator).toContain('# محاسبات')
    expect(faCalculator).toContain('یک‌هشتم')
    expect(faCalculator).toContain('مارجین')
    expect(faCalculator).not.toContain('جهت و جایگزین‌ها')
  })

  it('keeps moved terminology, calculator fallbacks, markets and filtering notes in Other', () => {
    const other = read('src/docs/en/general/other.md')
    expect(other).toContain('Using these terms in ClyTrade')
    expect(other).toContain('Calculations direction and fallbacks')
    expect(other).toContain('Markets and symbols')
    expect(other).toContain('Filtering and stats')
    expect(other).toContain('Direction is inferred from the stop')
    expect(other).toContain('recommended risk')
    expect(other).toContain('blank Fee')
    expect(other).toContain('sizes the position')
    expect(other).toContain('Include fees in risk')

    for (const label of [
      'Crypto',
      'Forex',
      'Stocks',
      'Futures',
      'Commodities',
      'Indices',
      'Bonds',
      'Options',
      'Unspecified',
    ]) {
      expect(other).toContain(label)
    }
    expect(other).toContain('Binance')
    expect(other).toContain('CoinGecko')
    expect(other).toContain('/documentation/journal')
    expect(other).toContain('/documentation/portfolio')
    expect(other).toContain('/documentation/alerts')
    expect(other).not.toContain('per tab')
    expect(other).not.toContain('not shared across tabs')
    expect(other).not.toContain('60 requests')
    expect(other).not.toContain('1,200')
    expect(other).not.toContain('IndexedDB')
    expect(other).not.toContain('Dexie')

    expect(other).toContain('Filters')
    expect(other).toContain('Done')
    expect(other).toContain('Clear all')
    expect(other).toContain('AND')
    expect(other).toContain('OR')
    expect(other).toContain('0.5')
    expect(other).toContain('duration in days')
    expect(other).toContain('first time the sheet opens')
    expect(other).toContain('All** is unbounded')
    expect(other).not.toContain('duration, performance')
    expect(other).not.toContain('first time the page is open')
    expect(other).not.toContain('PnL chart')
    expect(other).not.toContain('Future dates are excluded.')
    for (const label of ['7D', '30D', '90D', 'YTD', 'All']) {
      expect(other).toContain(label)
    }
    expect(other).not.toContain('in-memory')

    const faOther = read('src/docs/fa/general/other.md')
    expect(faOther).toContain('نامشخص')
    expect(faOther).toContain('Binance')
    expect(faOther).toContain('رکوردهای جدید')
    expect(faOther).toContain('نقشه‌برداری نماد (symbol mapping)')
    expect(faOther).not.toContain('پیش‌فرض معاملات جدید')
    expect(faOther).not.toContain('به‌ازای هر تب')
    expect(faOther).toContain('فیلترها')
    expect(faOther).toContain('7D')
    expect(faOther).toContain('YTD')
  })

  it('describes journal behavior, auto-close and formulas', () => {
    const journal = read('src/docs/en/general/journal.md')
    expect(journal).toContain('nine supported markets')
    expect(journal).not.toContain('futures and perp trades')
    expect(journal).toContain('clock time')
    expect(journal).toContain('2W · 1L · 1BE')
    expect(journal).toContain('auto-closed')
    expect(journal).toContain('gap')
    expect(journal).toContain('stale')
    expect(journal).toContain('conflict')
    expect(journal).toContain('Include fees in risk')
    expect(journal).toContain('plannedRiskReward')
    expect(journal).toContain('trimmed')
    expect(journal).toContain('Trade 1–N')
    expect(journal).toContain('mapping picker appears')
    expect(journal).toContain('bounded windows')
    expect(journal).not.toContain('always available')
    expect(journal).not.toContain('stored as typed')
    expect(journal).not.toContain('start–end action')
    expect(journal).not.toContain('Future dates are excluded.')
    expect(journal).not.toContain('15 minutes')
    expect(journal).not.toContain('/alerts/overview')

    const faJournal = read('src/docs/fa/general/journal.md')
    expect(faJournal).toContain('نُه بازار پشتیبانی‌شده')
    expect(faJournal).not.toContain('فیوچرز (futures) و پرپ')
    expect(faJournal).toContain('auto-closed')
    expect(faJournal).toContain('شامل کارمزد در ریسک')
    expect(faJournal).toContain('نقشه‌برداری نماد (symbol mapping)')
    expect(faJournal).toContain('بستن خودکار (auto-close)')
    expect(faJournal).toContain('**1.7**')
    expect(faJournal).toContain('**0.1**')
  })

  it('describes alerts, auto-close reviews and notifications concisely', () => {
    const alerts = read('src/docs/en/general/alerts.md')
    expect(alerts).toContain('Needs review')
    expect(alerts).toContain('Stale · last known')
    expect(alerts).toContain('inbox')
    expect(alerts).toContain('gap')
    expect(alerts).toContain('stale')
    expect(alerts).toContain('conflict')
    expect(alerts).toContain('1000%')
    expect(alerts).toContain('15–1440')
    expect(alerts).toContain('default 60')
    expect(alerts).toContain('Alert notifications (while app is open)')
    expect(alerts).toContain('Background monitoring')
    expect(alerts).toContain('Alerts status details sheet')
    expect(alerts).toContain('price unavailable')
    expect(alerts).toContain('Windows Settings')
    expect(alerts).toContain('Mobile browsers')
    expect(alerts).toContain('installed mobile PWAs')
    expect(alerts).toContain("app's notification settings on Android")
    expect(alerts).toContain('+N more')
    expect(alerts).not.toContain('Android/iOS system settings')
    expect(alerts).not.toContain('installed PWAs hide OS notification controls')
    expect(alerts).not.toContain('single-column')
    expect(alerts).not.toContain('Mark all read')
    expect(alerts).not.toContain('Clear history')
    expect(alerts).not.toContain('What it is for')
    expect(alerts).not.toContain('Related guides')
    expect(alerts).not.toContain('or all symbols')
    for (const forbidden of [
      'background-snapshot.json',
      'background-events.json',
      'per browser tab',
      'not shared across tabs',
      '/alerts/overview',
      '15 minutes',
      '1,200',
      '60 requests',
      'IndexedDB',
      'Dexie',
    ]) {
      expect(alerts, `alerts.md should not contain ${forbidden}`).not.toContain(forbidden)
    }
    expect(alerts).not.toContain('two per line')
    expect(alerts).not.toContain('Only crypto is covered in 0.5')
    expect(alerts).not.toContain('Windows does not expose')
    expect(alerts).not.toContain('review panel stays above both')

    const faAlerts = read('src/docs/fa/general/alerts.md')
    expect(faAlerts).toContain('تارگت')
    expect(faAlerts).toContain('حد ضرر')
    expect(faAlerts).toContain('نیازمند بررسی')
    expect(faAlerts).toContain('PWAهای موبایل نصب‌شده')
    expect(faAlerts).toContain('تنظیمات اعلان برنامه در اندروید')
    expect(faAlerts).not.toContain('اندروید/iOS')
    expect(faAlerts).toContain('+N مورد دیگر')
    expect(faAlerts).not.toContain('+N more')
    expect(faAlerts).not.toContain('استاپ')
  })

  it('describes local data, backups, restore, samples and reset', () => {
    for (const locale of ['en', 'fa']) {
      const path = `src/docs/${locale}/general/data-and-backups.md`
      const body = read(path)
      for (const token of [
        'schemaVersion',
        'IndexedDB',
        'Dexie',
        'isSample',
        'alertDedupe',
        'background-snapshot',
        'background-events',
        '/alerts/overview',
      ]) {
        expect(body, `${path} should not contain ${token}`).not.toContain(token)
      }
    }

    const data = read('src/docs/en/general/data-and-backups.md')
    expect(data).toContain('CoinGecko')
    expect(data).toContain('What is not backed up')
    expect(data).toContain('Merge')
    expect(data).toContain('Replace')
    expect(data).toContain('sample data')
    expect(data).toContain('never included in backups')
    expect(data).toContain('stays local')
    expect(data).toContain('Restoring does not re-trigger onboarding or a factory reset.')
    expect(data).not.toContain('Replace restore does not reset data')
    expect(data).toContain('factory reset')

    const faData = read('src/docs/fa/general/data-and-backups.md')
    expect(faData).toContain('ادغام')
    expect(faData).toContain('جایگزینی')
    expect(faData).toContain('کلید')
    expect(faData).toContain('بازنشانی')
  })

  it('describes portfolio pricing, allocation and formulas', () => {
    const portfolio = read('src/docs/en/general/portfolio.md')
    expect(portfolio).toContain('effective price')
    expect(portfolio).toContain('valued at cost')
    expect(portfolio).toContain('stale')
    expect(portfolio).toContain('Average cost')
    expect(portfolio).toContain('shown only for Crypto holdings')
    expect(portfolio).toContain(
      'screen-reader table lists value, share and unrealized PnL by asset',
    )
    expect(portfolio).not.toContain('one stable color per asset')
    expect(portfolio).not.toContain('toggle stays editable for every holding')
    expect(portfolio).not.toContain('PnL by asset chart')
    expect(portfolio).not.toContain('15 minutes')
    expect(portfolio).not.toContain('Related:')
    expect(portfolio).toContain('| Symbol')
    expect(portfolio).toContain('| Meaning')

    const faPortfolio = read('src/docs/fa/general/portfolio.md')
    expect(faPortfolio).toContain('قیمت مؤثر')
    expect(faPortfolio).toContain('تخصیص')
    expect(faPortfolio).not.toContain('یک رنگ پایدار برای هر دارایی')
    expect(faPortfolio).not.toContain('نمودار سود و زیان هر دارایی')
    expect(faPortfolio).toContain('| نماد')
  })

  it('keeps README current for the package version and notices', () => {
    const version = (JSON.parse(read('package.json')) as { version: string }).version
    const readme = read('README.md')
    expect(readme).toContain(version)
    expect(readme).toContain(`ClyTrade-v${version}-windows-x64.exe`)
    expect(readme).toContain(`ClyTrade-v${version}-windows-x64-setup.exe`)
    expect(readme).toContain(`ClyTrade-v${version}-android-universal.apk`)
    const artifactVersions = [
      ...readme.matchAll(
        /ClyTrade-v([0-9A-Za-z][0-9A-Za-z.-]*?)-(?:windows-x64(?:-setup)?\.exe|android-universal\.apk)/g,
      ),
    ].map((match) => match[1])
    expect(new Set(artifactVersions)).toEqual(new Set([version]))
    const downloadTags = [...readme.matchAll(/releases\/download\/v([^/]+)\//g)].map(
      (match) => match[1],
    )
    expect(new Set(downloadTags)).toEqual(new Set([version]))
    expect(readme).toContain('THIRD_PARTY_NOTICES.md')
    expect(readme).toContain('SHA256SUMS')
    expect(readme).toContain('PWA-only')
    expect(readme).not.toContain("What's new in v0.9.0")
    expect(readme).not.toContain('ClyTrade-v0.9.0')
    expect(readme).not.toContain('ClyTrade-0.9.0')
  })

  it('keeps the masterplan marked as historical', () => {
    expect(read('masterplan.md')).toMatch(/Historical document/)
  })
})
