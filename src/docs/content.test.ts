import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8')
}

describe('documentation content', () => {
  it('describes current onboarding and terminology', () => {
    const gettingStarted = read('src/docs/en/general/getting-started.md')
    expect(gettingStarted).toContain('five-step')
    expect(gettingStarted).toContain('Skip setup')
    expect(gettingStarted).toContain('Run setup again')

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
    expect(journal).not.toContain('15 minutes')
    expect(journal).not.toContain('/alerts/overview')

    const faJournal = read('src/docs/fa/general/journal.md')
    expect(faJournal).toContain('auto-closed')
    expect(faJournal).toContain('شامل کارمزد در ریسک')
  })

  it('describes truthful alerts, notifications and background monitoring', () => {
    const alerts = read('src/docs/en/general/alerts.md')
    expect(alerts).toContain('single-column')
    expect(alerts).toContain('Needs review')
    expect(alerts).toContain('Stale · last known')
    expect(alerts).toContain('Windows Settings')
    expect(alerts).toContain('mobile')
    expect(alerts).toContain('inbox')
    expect(alerts).toContain('/alerts/overview')
    expect(alerts).toContain('background-snapshot.json')
    expect(alerts).toContain('per browser tab')
    expect(alerts).not.toContain('two per line')
    expect(alerts).not.toContain('Only crypto is covered in 0.5')
    expect(alerts).not.toContain('Windows does not expose')
    expect(alerts).not.toContain('review panel stays above both')
    const faAlerts = read('src/docs/fa/general/alerts.md')
    expect(faAlerts).toContain('تارگت')
    expect(faAlerts).toContain('حد ضرر')
    expect(faAlerts).not.toContain('استاپ')
  })

  it('describes v4 backups, samples, reset and privacy accurately', () => {
    const data = read('src/docs/en/general/data-and-backups.md')
    expect(data).toContain('"schemaVersion": 4')
    expect(data).toContain('alertDedupe')
    expect(data).toContain('isSample')
    expect(data).toContain('14 days')
    expect(data).toContain('factory reset')
    expect(data).toContain('language mirror')
    expect(data).toContain('Replace restore does not')
    expect(data).toContain('CoinGecko')
    expect(data).not.toContain('"schemaVersion": 3')
    const faData = read('src/docs/fa/general/data-and-backups.md')
    expect(faData).toContain('"schemaVersion": 4')
    expect(faData).toContain('isSample')
    expect(faData).toContain('بازنشانی کامل')
  })

  it('keeps portfolio and markets docs current', () => {
    const portfolio = read('src/docs/en/general/portfolio.md')
    expect(portfolio).toContain('Quantity must be greater than zero')
    expect(portfolio).toContain('effective price')
    expect(portfolio).toContain('15 minutes')

    const markets = read('src/docs/en/general/markets-and-symbols.md')
    expect(markets).toContain('per tab')
    expect(markets).toContain('not shared across tabs')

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
