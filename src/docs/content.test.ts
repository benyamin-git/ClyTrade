import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const GUIDE_SLUGS = [
  'getting-started',
  'trading-concepts-and-terminology',
  'position-calculator',
  'journal',
  'portfolio',
  'alerts',
  'markets-and-symbols',
  'filtering-and-stats',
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
  'general/markets.md',
  'general/filtering.md',
  'calculators/overview.md',
]

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8')
}

describe('documentation content', () => {
  it('ships all nine guides without retired internals or meta pages', () => {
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

  it('describes getting started and terminology', () => {
    const gettingStarted = read('src/docs/en/general/getting-started.md')
    expect(gettingStarted).toContain('five-step')
    expect(gettingStarted).toContain('Skip setup')
    expect(gettingStarted).toContain('Run setup again')
    expect(gettingStarted).toContain('What ClyTrade is')
    expect(gettingStarted).toContain('/documentation/position-calculator')
    expect(gettingStarted).toContain('/documentation/journal')
    expect(gettingStarted).toContain('/documentation/portfolio')
    expect(gettingStarted).toContain('/documentation/alerts')
    for (const path of [
      'src/docs/en/general/getting-started.md',
      'src/docs/fa/general/getting-started.md',
    ]) {
      const body = read(path)
      expect(body).not.toMatch(
        /Themes|Language & Direction|AI Usage|Platforms & Releases|Design Philosophy|M-39|H-12|IndexedDB|فلسفهٔ طراحی|هوش مصنوعی|پلتفرم‌ها و انتشارها|زبان و جهت/,
      )
    }

    const terminology = read('src/docs/en/general/trading-concepts-and-terminology.md')
    expect(terminology).toContain('stop-loss')
    expect(terminology).toContain('take-profit')
    expect(terminology).toContain('R multiple')
    expect(terminology).toContain('unrealized')

    const faTerminology = read('src/docs/fa/general/trading-concepts-and-terminology.md')
    expect(faTerminology).toContain('تارگت')
    expect(faTerminology).toContain('حد ضرر')
    expect(faTerminology).toMatch(/تارگت \([^)]*[A-Za-z][^)]*\)/)
  })

  it('describes calculator behavior and assumptions', () => {
    const calculator = read('src/docs/en/general/position-calculator.md')
    expect(calculator).toContain('one-eighth Kelly')
    expect(calculator).toContain('highest multiple of 5')
    expect(calculator).toContain('20%')
    expect(calculator).toContain('per side')
    expect(calculator).toContain('Include fees in risk')
    expect(calculator).toContain('Maintenance margin')
    expect(calculator).toContain('feePerSide')
    expect(calculator).toContain('sizes the position')
    expect(calculator).not.toContain('Recommended risk is one-eighth Kelly and is display-only')
    expect(calculator).not.toMatch(/break-even win rate and expectancy/i)
    expect(calculator).toMatch(/blank Fee[\s\S]*recommended risk/)
    expect(calculator).not.toContain('ROI on margin')
    expect(calculator).not.toMatch(/refresh interval/i)

    const faCalculator = read('src/docs/fa/general/position-calculator.md')
    expect(faCalculator).toContain('یک‌هشتم')
    expect(faCalculator).toContain('مارجین')
  })

  it('describes journal behavior, auto-close and formulas', () => {
    const journal = read('src/docs/en/general/journal.md')
    expect(journal).toContain('futures and perp trades')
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
    expect(faJournal).toContain('auto-closed')
    expect(faJournal).toContain('شامل کارمزد در ریسک')
    expect(faJournal).toContain('نقشه‌برداری نماد (symbol mapping)')
    expect(faJournal).toContain('بستن خودکار (auto-close)')
    expect(faJournal).toContain('**1.7**')
    expect(faJournal).toContain('**0.1**')
  })

  it('describes alerts, auto-close reviews and notifications', () => {
    const alerts = read('src/docs/en/general/alerts.md')
    expect(alerts).toContain('single-column')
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
    expect(alerts).toContain(
      'Background monitoring** is available in the Alerts status details sheet',
    )
    expect(alerts).toContain('Every open trade with at least one target or stop')
    expect(alerts).toContain('price unavailable')
    expect(alerts).toContain('no longer actionable')
    expect(alerts).not.toContain('or all symbols')
    expect(alerts).not.toContain('status details and in Preferences')
    expect(alerts).not.toContain('The copy notes that the trade may have changed')
    expect(alerts).toContain('Windows Settings')
    expect(alerts).toContain('mobile')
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
    expect(faAlerts).toContain('+N مورد دیگر')
    expect(faAlerts).not.toContain('+N more')
    expect(faAlerts).not.toContain('استاپ')
  })

  it('describes filtering, combination rules and time ranges', () => {
    const filtering = read('src/docs/en/general/filtering-and-stats.md')
    expect(filtering).toContain('Filters')
    expect(filtering).toContain('Done')
    expect(filtering).toContain('Clear all')
    expect(filtering).toContain('AND')
    expect(filtering).toContain('OR')
    expect(filtering).toContain('0.5')
    expect(filtering).toContain('/documentation/journal')
    expect(filtering).toContain('/documentation/portfolio')
    expect(filtering).toContain('duration (in days) is a field inside Performance')
    expect(filtering).toContain('first time the sheet opens')
    expect(filtering).toContain('All has no end bound')
    expect(filtering).not.toContain('duration, performance')
    expect(filtering).not.toContain('first time the page is open')
    expect(filtering).not.toContain('PnL chart')
    expect(filtering).not.toContain('Future dates are excluded.')
    for (const label of ['7D', '30D', '90D', 'YTD', 'All']) {
      expect(filtering).toContain(label)
    }
    expect(filtering).not.toContain('in-memory')
    expect(filtering).not.toContain('IndexedDB')
    expect(filtering).not.toContain('Dexie')

    const faFiltering = read('src/docs/fa/general/filtering-and-stats.md')
    expect(faFiltering).toContain('فیلترها')
    expect(faFiltering).toContain('7D')
    expect(faFiltering).toContain('YTD')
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
    expect(portfolio).toContain('screen-reader table lists unrealized PnL by asset')
    expect(portfolio).not.toContain('toggle stays editable for every holding')
    expect(portfolio).not.toContain('PnL by asset chart')
    expect(portfolio).not.toContain('15 minutes')

    const faPortfolio = read('src/docs/fa/general/portfolio.md')
    expect(faPortfolio).toContain('قیمت مؤثر')
    expect(faPortfolio).toContain('تخصیص')
    expect(faPortfolio).not.toContain('نمودار سود و زیان هر دارایی')
  })

  it('describes markets and symbols', () => {
    const markets = read('src/docs/en/general/markets-and-symbols.md')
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
      expect(markets).toContain(label)
    }
    expect(markets).toContain('Binance')
    expect(markets).toContain('CoinGecko')
    expect(markets).toContain('/documentation/journal')
    expect(markets).toContain('/documentation/portfolio')
    expect(markets).toContain('/documentation/alerts')
    expect(markets).not.toContain('per tab')
    expect(markets).not.toContain('not shared across tabs')
    expect(markets).not.toContain('60 requests')
    expect(markets).not.toContain('1,200')
    expect(markets).not.toContain('IndexedDB')
    expect(markets).not.toContain('Dexie')

    const faMarkets = read('src/docs/fa/general/markets-and-symbols.md')
    expect(faMarkets).toContain('نامشخص')
    expect(faMarkets).toContain('Binance')
    expect(faMarkets).toContain('رکوردهای جدید')
    expect(faMarkets).toContain('نقشه‌برداری نماد (symbol mapping)')
    expect(faMarkets).not.toContain('پیش‌فرض معاملات جدید')
    expect(faMarkets).not.toContain('به‌ازای هر تب')

    expect(read('masterplan.md')).toMatch(/Historical document/)
  })

  it('keeps README current for v0.13.2 and notices', () => {
    const readme = read('README.md')
    expect(readme).toContain('0.13.2')
    expect(readme).toContain('ClyTrade-v0.13.2-windows-x64.exe')
    expect(readme).toContain('ClyTrade-v0.13.2-windows-x64-setup.exe')
    expect(readme).toContain('ClyTrade-v0.13.2-android-universal.apk')
    expect(readme).not.toContain('ClyTrade-v0.13.1')
    expect(readme).not.toContain('ClyTrade-v1.0.0')
    expect(readme).toContain('THIRD_PARTY_NOTICES.md')
    expect(readme).toContain('PWA-only')
    expect(readme).not.toContain("What's new in v0.9.0")
    expect(readme).not.toContain('ClyTrade-0.9.0')
    expect(readme).not.toContain('ClyTrade-v0.9.0')
  })
})
