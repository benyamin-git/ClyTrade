import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HOST = '127.0.0.1'
const PORT = Number(process.env.MOCKUPS_PORT ?? 5201)
const BASE_URL = `http://${HOST}:${PORT}`
const OUT_DIR = path.join(ROOT, 'screenshots', 'v0.9')
const SETTLE_MS = 700
const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
}
const THEMES = ['light', 'dark', 'oled']

const PAGES = [
  {
    slug: 'journal-overview',
    route: '/journal/overview',
    ready: (page) => page.getByText('BTCUSDT').first(),
  },
  {
    slug: 'journal-stats',
    route: '/journal/stats',
    ready: (page) => page.getByText('Equity curve'),
    prepare: async (page) => {
      await page
        .getByRole('radiogroup', { name: 'Time range' })
        .getByRole('radio', { name: 'All' })
        .click()
    },
  },
  {
    slug: 'portfolio-overview',
    route: '/portfolio/overview',
    ready: (page) => page.getByText('BTC', { exact: true }).first(),
  },
  {
    slug: 'portfolio-stats',
    route: '/portfolio/stats',
    ready: (page) => page.getByText('Portfolio map'),
  },
  {
    slug: 'alerts',
    route: '/alerts/overview',
    ready: (page) => page.getByTestId('alerts-rules'),
  },
  {
    slug: 'calculations',
    route: '/calculations/overview',
    ready: (page) => page.getByRole('heading', { name: 'Position Calculator' }),
    prepare: async (page) => {
      await page.getByLabel('Risk').fill('250')
      await page.getByLabel('Entry price').fill('68200')
      await page.getByLabel('Target price').fill('72000')
      await page.getByLabel('Stop price').fill('66800')
      await page.getByLabel('Fee per side').fill('0.05')
      await page.getByLabel('Leverage').fill('10')
      await page.getByLabel('Maintenance margin').fill('0.5')
      await page.getByLabel('Win rate').fill('52')
    },
  },
  {
    slug: 'settings-preferences',
    route: '/settings/preferences',
    ready: (page) => page.getByText('Trading defaults'),
  },
  {
    slug: 'settings-themes',
    route: '/settings/themes',
    ready: (page) => page.getByText('Light', { exact: true }),
  },
  {
    slug: 'settings-data',
    route: '/settings/data',
    ready: (page) => page.getByText('Export'),
  },
  {
    slug: 'settings-docs',
    route: '/settings/documentation',
    ready: (page) => page.getByText('Start here'),
  },
]

const OVERLAYS = [
  {
    slug: 'trade-form',
    route: '/journal/overview',
    ready: (page) => page.getByText('BTCUSDT').first(),
    prepare: async (page) => {
      await page.getByText('BTCUSDT').first().click()
      await page.getByRole('dialog', { name: /BTCUSDT/ }).waitFor({ timeout: 10_000 })
    },
  },
  {
    slug: 'asset-form',
    route: '/portfolio/overview',
    ready: (page) => page.getByText('BTC', { exact: true }).first(),
    prepare: async (page) => {
      await page.getByText('BTC', { exact: true }).first().click()
      await page.getByRole('dialog', { name: /BTC/ }).waitFor({ timeout: 10_000 })
    },
  },
  {
    slug: 'journal-filters',
    route: '/journal/overview',
    ready: (page) => page.getByText('BTCUSDT').first(),
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Filters' }).click()
      await page.getByRole('dialog').waitFor({ timeout: 10_000 })
      await page.getByRole('button', { name: 'Market' }).click()
      await page.getByRole('button', { name: 'Direction' }).click()
    },
  },
  {
    slug: 'alert-rule-form',
    route: '/alerts/overview',
    ready: (page) => page.getByTestId('alerts-rules'),
    prepare: async (page) => {
      await page.getByRole('button', { name: 'New alert' }).click()
      const dialog = page.getByRole('dialog', { name: 'New alert' })
      await dialog.waitFor({ timeout: 10_000 })
      await dialog.getByLabel('Level').fill('72000')
      await dialog.getByLabel('Note').fill('Watch the breakout retest')
    },
  },
  {
    slug: 'delete-confirmation',
    route: '/journal/overview',
    ready: (page) => page.getByText('BTCUSDT').first(),
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Delete BTCUSDT' }).first().click()
      await page.getByRole('dialog', { name: 'Delete trade' }).waitFor({ timeout: 10_000 })
    },
  },
  {
    slug: 'docs-reader',
    route: '/settings/documentation',
    ready: (page) => page.getByText('Start here'),
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Open guide' }).click()
      await page.getByRole('dialog').waitFor({ timeout: 10_000 })
    },
  },
]

function startServer() {
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  const output = []
  const child = spawn(
    process.execPath,
    [viteBin, '--host', HOST, '--port', String(PORT), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8')
    stream.on('data', (chunk) => {
      output.push(chunk)
      if (output.length > 50) output.shift()
    })
  }
  return { child, output: () => output.join('') }
}

async function waitForServer(server, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) {
      throw new Error(`Vite exited early:\n${server.output()}`)
    }
    try {
      const response = await fetch(BASE_URL)
      if (response.ok) return
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`Vite did not start at ${BASE_URL} within ${timeoutMs / 1000}s`)
}

async function seed(page) {
  await page.goto(`${BASE_URL}/#/settings/data`, { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Load sample data' }).click()
  await page.getByRole('button', { name: 'Load samples' }).click()
  await page.getByText('Sample data loaded.').waitFor({ timeout: 10_000 })

  await page.evaluate(async () => {
    const alerts = await import('/src/data/repositories/alerts.repo.ts')
    const trades = await import('/src/data/repositories/trades.repo.ts')
    const list = await trades.listTrades()
    const open = list.find((trade) => trade.status === 'open' && trade.market === 'crypto')
    const tradeId = open?.id ?? null
    const target = open?.targetPrice ?? 72000
    const stop = open?.stopPrice ?? 61000
    const now = Date.now()

    await alerts.createAlert({
      kind: 'price',
      symbol: 'BTC',
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
      priceMode: 'crossing',
      level: 70000,
      rangeLow: null,
      rangeHigh: null,
      percent: null,
      percentDirection: null,
      repeat: 'once',
      cooldownMinutes: 60,
      referencePrice: 68200,
      lastPrice: 68100,
      armed: true,
      enabled: true,
      note: 'Watch the breakout retest',
      lastFiredAt: now - 1000 * 60 * 60 * 6,
    })
    await alerts.createAlert({
      kind: 'percent',
      symbol: 'ETH',
      binanceSymbol: 'ETHUSDT',
      coingeckoId: 'ethereum',
      priceMode: null,
      level: null,
      rangeLow: null,
      rangeHigh: null,
      percent: 5,
      percentDirection: 'both',
      repeat: 'cooldown',
      cooldownMinutes: 240,
      referencePrice: 3450,
      lastPrice: 3480,
      armed: true,
      enabled: true,
      note: null,
      lastFiredAt: null,
    })
    await alerts.createAlert({
      kind: 'price',
      symbol: 'SOL',
      binanceSymbol: 'SOLUSDT',
      coingeckoId: 'solana',
      priceMode: 'range',
      level: null,
      rangeLow: 160,
      rangeHigh: 190,
      percent: null,
      percentDirection: null,
      repeat: 'cross-back',
      cooldownMinutes: 60,
      referencePrice: 175,
      lastPrice: 174.2,
      armed: true,
      enabled: false,
      note: null,
      lastFiredAt: now - 1000 * 60 * 60 * 30,
    })

    if (tradeId !== null) {
      await alerts.createAlertEvent({
        kind: 'gap',
        tradeId,
        ruleId: null,
        symbol: 'BTCUSDT',
        price: 61800,
        level: null,
        targetPrice: target,
        stopPrice: stop,
        at: now - 1000 * 60 * 18,
        provider: 'binance',
        status: 'unread',
        resolution: null,
        readAt: null,
      })
      await alerts.createAlertEvent({
        kind: 'stale',
        tradeId,
        ruleId: null,
        symbol: 'BTCUSDT',
        price: 68120,
        level: null,
        targetPrice: target,
        stopPrice: stop,
        at: now - 1000 * 60 * 44,
        provider: 'binance',
        status: 'unread',
        resolution: null,
        readAt: null,
      })
    }
    await alerts.createAlertEvent({
      kind: 'target',
      tradeId: null,
      ruleId: null,
      symbol: 'ETH',
      price: 3620,
      level: 3620,
      targetPrice: null,
      stopPrice: null,
      at: now - 1000 * 60 * 60 * 8,
      provider: 'binance',
      status: 'read',
      resolution: null,
      readAt: now - 1000 * 60 * 60 * 7,
    })
    await alerts.createAlertEvent({
      kind: 'level',
      tradeId: null,
      ruleId: null,
      symbol: 'SOL',
      price: 190,
      level: 190,
      targetPrice: null,
      stopPrice: null,
      at: now - 1000 * 60 * 60 * 26,
      provider: 'binance',
      status: 'resolved',
      resolution: 'refresh',
      readAt: now - 1000 * 60 * 60 * 25,
    })
  })
}

async function setTheme(page, theme) {
  await page.evaluate((value) => {
    localStorage.setItem('clytrade.theme', value)
  }, theme)
  await page.reload({ waitUntil: 'load' })
  await page.evaluate(async () => {
    await globalThis.document.fonts.ready
  })
}

async function capture(page, spec, file) {
  const pageErrors = []
  const onPageError = (error) => pageErrors.push(error)
  page.on('pageerror', onPageError)
  try {
    await page.goto(`${BASE_URL}/#${spec.route}`, { waitUntil: 'load' })
    await spec.ready(page).first().waitFor({ timeout: 15_000 })
    if (spec.prepare) await spec.prepare(page)
    await page.evaluate(async () => {
      await globalThis.document.fonts.ready
    })
    await page.waitForTimeout(SETTLE_MS)
    if (pageErrors.length > 0) {
      throw new Error(`Page error on ${spec.route}: ${pageErrors[0].message}`)
    }
    await page.screenshot({ path: file, animations: 'disabled' })
    console.log(`  saved ${path.relative(ROOT, file)}`)
  } finally {
    page.off('pageerror', onPageError)
  }
}

async function main() {
  console.log(`Starting Vite on ${BASE_URL}`)
  const server = startServer()
  const shutdown = () => {
    if (server.child.exitCode === null) server.child.kill('SIGTERM')
  }
  process.on('exit', shutdown)
  process.on('SIGINT', () => {
    shutdown()
    process.exit(130)
  })
  process.on('SIGTERM', () => {
    shutdown()
    process.exit(143)
  })

  let browser
  try {
    await waitForServer(server)
    browser = await chromium.launch()
    const context = await browser.newContext({
      viewport: VIEWPORTS.desktop,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    console.log('Loading sample data')
    await seed(page)

    for (const theme of THEMES) {
      console.log(`Theme ${theme}`)
      await setTheme(page, theme)
      for (const [size, viewport] of Object.entries(VIEWPORTS)) {
        await page.setViewportSize(viewport)
        const dir = path.join(OUT_DIR, theme, size)
        await mkdir(dir, { recursive: true })
        for (const spec of PAGES) {
          await capture(page, spec, path.join(dir, `${spec.slug}.png`))
        }
      }
    }

    console.log('Overlays (dark)')
    await setTheme(page, 'dark')
    for (const [size, viewport] of Object.entries(VIEWPORTS)) {
      await page.setViewportSize(viewport)
      const dir = path.join(OUT_DIR, 'dark', size, 'overlays')
      await mkdir(dir, { recursive: true })
      for (const spec of OVERLAYS) {
        await capture(page, spec, path.join(dir, `${spec.slug}.png`))
      }
    }

    const count =
      THEMES.length * Object.keys(VIEWPORTS).length * PAGES.length +
      Object.keys(VIEWPORTS).length * OVERLAYS.length
    console.log(`Done: ${count} screenshots in ${path.relative(ROOT, OUT_DIR)}`)
  } finally {
    if (browser) await browser.close()
    shutdown()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
