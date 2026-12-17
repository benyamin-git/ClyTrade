import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8')
}

describe('documentation content', () => {
  it('describes current onboarding, calculator and release behavior', () => {
    const gettingStarted = read('src/docs/en/general/getting-started.md')
    expect(gettingStarted).toContain('five-step')
    expect(gettingStarted).toContain('Skip setup')
    expect(gettingStarted).toContain('Run setup again')

    const calculator = read('src/docs/en/calculators/overview.md')
    expect(calculator).toContain('one-eighth Kelly')
    expect(calculator).toContain('highest multiple of 5')
    expect(calculator).toContain('20%')
    expect(calculator).toContain('per side')
    expect(calculator).not.toContain('ROI on margin')

    const design = read('src/docs/en/general/design-philosophy.md')
    expect(design).toContain('Account size')
    expect(design).toContain('one-eighth Kelly')
    expect(design).toContain('M-39')
    expect(design).not.toContain('ROI on margin')
    expect(design).not.toContain('unit toggle')
    expect(design).not.toContain('risk %')

    const releases = read('src/docs/en/general/releases.md')
    expect(releases).toContain('0.13.1')
    expect(releases).toContain('PWA-only')
    expect(releases).toContain('/alerts/overview')
    expect(releases).toContain('ClyTrade-v0.13.1-windows-x64.exe')
    expect(releases).not.toContain('ClyTrade-v0.13.0')
    expect(releases).not.toContain('ClyTrade-v1.0.0')
    expect(releases).not.toContain('Windows does not expose notification tap actions')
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

  it('keeps themes, language, journal, portfolio and markets docs current', () => {
    const themes = read('src/docs/en/general/themes.md')
    expect(themes).toContain('pure-grey')
    expect(themes).toContain('independent of the accent')
    expect(themes).toContain('M-39')
    expect(themes).toContain('3:1')
    expect(themes).not.toContain('tints the surfaces')

    const language = read('src/docs/en/general/language.md')
    expect(language).toContain('Persian date-input limitation')
    expect(language).toContain('dir="ltr"')
    expect(language).not.toContain('always matches the dates shown')

    const journal = read('src/docs/en/general/journal.md')
    expect(journal).toContain('open crypto trades')
    expect(journal).toContain('2W · 1L · 1BE')
    expect(journal).toContain('days')
    expect(journal).toContain('market price')
    expect(journal).toContain('clock time')

    const portfolio = read('src/docs/en/general/portfolio.md')
    expect(portfolio).toContain('Quantity must be greater than zero')
    expect(portfolio).toContain('effective price')
    expect(portfolio).toContain('15 minutes')

    const markets = read('src/docs/en/general/markets.md')
    expect(markets).toContain('per tab')
    expect(markets).toContain('not shared across tabs')

    expect(read('masterplan.md')).toMatch(/Historical document/)
  })

  it('keeps README current for v0.13.1 and notices', () => {
    const readme = read('README.md')
    expect(readme).toContain('0.13.1')
    expect(readme).toContain('ClyTrade-v0.13.1-windows-x64.exe')
    expect(readme).toContain('ClyTrade-v0.13.1-windows-x64-setup.exe')
    expect(readme).toContain('ClyTrade-v0.13.1-android-universal.apk')
    expect(readme).not.toContain('ClyTrade-v0.13.0')
    expect(readme).not.toContain('ClyTrade-v1.0.0')
    expect(readme).toContain('THIRD_PARTY_NOTICES.md')
    expect(readme).toContain('PWA-only')
    expect(readme).not.toContain("What's new in v0.9.0")
    expect(readme).not.toContain('ClyTrade-0.9.0')
    expect(readme).not.toContain('ClyTrade-v0.9.0')
  })
})
