import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { chromium } from 'playwright'
import {
  DEVICES,
  FAILING_IMPACTS,
  GLASS_MODES,
  LOCALES,
  ROUTES,
  THEMES,
  WCAG_TAGS,
  filterA11yValues,
  partitionViolations,
} from './a11y-config.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HOST = '127.0.0.1'
const PORT = Number(process.env.A11Y_PORT ?? 5198)
const BASE_URL = process.env.A11Y_URL ?? `http://${HOST}:${PORT}`
const EXTERNAL_SERVER = process.env.A11Y_URL !== undefined
const SETTLE_MS = 200
const ONBOARDING_KEY = 'clytrade.onboarding.v1'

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

async function waitForRouteReady(page) {
  await page.waitForFunction(
    () => {
      const main = globalThis.document.querySelector('main')
      if (!main) return false
      if (main.querySelector('[aria-busy="true"]')) return false
      const text = (main.textContent ?? '').trim()
      return text.length > 0 && !text.startsWith('Loading')
    },
    undefined,
    { timeout: 15_000 },
  )
}

const SAMPLE_LABELS = {
  en: {
    load: 'Load sample data',
    confirm: 'Load samples',
    loaded: 'Sample data loaded.',
  },
  fa: {
    load: 'بارگذاری دادهٔ نمونه',
    confirm: 'بارگذاری نمونه‌ها',
    loaded: 'دادهٔ نمونه بارگذاری شد.',
  },
}

async function seedSampleData(page, locale) {
  const labels = SAMPLE_LABELS[locale]
  await page.goto(`${BASE_URL}/#/settings/data`, { waitUntil: 'load' })
  await waitForRouteReady(page)
  await page.getByRole('button', { name: labels.load }).click()
  await page.getByRole('button', { name: labels.confirm }).click()
  await page.getByText(labels.loaded).waitFor({ timeout: 10_000 })
  await page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = globalThis.indexedDB.open('clytrade')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise((resolve, reject) => {
      const storeNames = ['trades', 'priceAlerts', 'alertEvents']
      const transaction = database.transaction(storeNames, 'readwrite')
      const now = Date.now()
      transaction.objectStore('priceAlerts').put({
        id: 'a11y-alert-btc',
        kind: 'price',
        symbol: 'BTC',
        binanceSymbol: 'BTCUSDT',
        coingeckoId: null,
        priceMode: 'above',
        level: 70000,
        rangeLow: null,
        rangeHigh: null,
        percent: null,
        percentDirection: null,
        repeat: 'once',
        cooldownMinutes: 60,
        referencePrice: null,
        lastPrice: null,
        armed: true,
        enabled: true,
        note: 'Audit note',
        lastFiredAt: null,
        createdAt: now,
        updatedAt: now,
      })
      transaction.objectStore('alertEvents').put({
        id: 'a11y-event-target',
        kind: 'target',
        tradeId: null,
        ruleId: 'a11y-alert-btc',
        symbol: 'BTC',
        price: 70100,
        level: 70000,
        targetPrice: null,
        stopPrice: null,
        at: now - 60_000,
        provider: 'binance',
        status: 'unread',
        resolution: null,
        readAt: null,
        createdAt: now - 60_000,
        note: 'Audit note',
      })
      const tradesRequest = transaction.objectStore('trades').getAll()
      tradesRequest.onsuccess = () => {
        const trades = Array.isArray(tradesRequest.result) ? tradesRequest.result : []
        const trade = trades.find(
          (row) =>
            row &&
            row.status === 'open' &&
            row.market === 'crypto' &&
            (row.binanceSymbol !== null || row.coingeckoId !== null),
        )
        if (trade) {
          transaction.objectStore('alertEvents').put({
            id: 'a11y-event-stale',
            kind: 'stale',
            tradeId: trade.id,
            ruleId: null,
            symbol: trade.symbol,
            price: trade.entryPrice,
            level: null,
            targetPrice: null,
            stopPrice: null,
            at: now - 120_000,
            provider: 'binance',
            status: 'unread',
            resolution: null,
            readAt: null,
            createdAt: now - 120_000,
            note: 'Audit stale review',
          })
        }
      }
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
    database.close()
  })
}

async function closeOpenDialog(page) {
  const dialog = page.locator('[role="dialog"]:not([aria-hidden="true"])')
  if ((await dialog.count()) === 0) return
  await page.keyboard.press('Escape')
  await dialog
    .first()
    .waitFor({ state: 'detached', timeout: 5_000 })
    .catch(() => undefined)
}

async function auditCombo(page, deviceName, locale, theme, glass, totals, failures) {
  const combo = { audits: 0, violations: 0, excluded: 0 }
  for (const spec of ROUTES) {
    await page.goto(`${BASE_URL}/#${spec.route}`, { waitUntil: 'load' })
    await waitForRouteReady(page)
    if (spec.prepare) await spec.prepare(page)
    await page.waitForTimeout(SETTLE_MS)
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
    const candidates = results.violations.filter((violation) =>
      FAILING_IMPACTS.includes(violation.impact),
    )
    const { failing, excluded } = partitionViolations(candidates, { glass, theme })
    combo.audits += 1
    combo.violations += failing.length
    combo.excluded += excluded.length
    totals.audits += 1
    totals.violations += failing.length
    totals.excluded += excluded.length
    for (const violation of failing) {
      const label = `[${deviceName} ${locale} ${theme} glass=${glass}] ${spec.label}`
      failures.push(`${label}: ${violation.impact} ${violation.id}`)
      for (const node of violation.nodes) {
        failures.push(`    ${node.target.join(' ')}`)
      }
    }
    await closeOpenDialog(page)
  }
  console.log(
    `[${deviceName} ${locale} ${theme} glass=${glass}] ${combo.audits} audits, ${combo.violations} violations, ${combo.excluded} allowlisted`,
  )
}

async function verifyForcedColors(browser) {
  const context = await browser.newContext({
    ...DEVICES[0].options,
    forcedColors: 'active',
  })
  try {
    await context.addInitScript((storageKey) => {
      try {
        localStorage.setItem(storageKey, '1')
      } catch {
        // storage unavailable
      }
    }, ONBOARDING_KEY)
    const page = await context.newPage()
    await page.goto(`${BASE_URL}/#/settings/preferences`, { waitUntil: 'load' })
    await waitForRouteReady(page)
    const seen = { input: false, select: false, button: false }
    for (let index = 0; index < 160; index += 1) {
      await page.keyboard.press('Tab')
      const active = await page.evaluate(() => {
        const element = globalThis.document.activeElement
        if (!(element instanceof globalThis.HTMLElement) || element === globalThis.document.body)
          return null
        const tag = element.tagName.toLowerCase()
        const role = element.getAttribute('role')
        const kind =
          tag === 'input' || tag === 'textarea'
            ? 'input'
            : role === 'combobox' || tag === 'select'
              ? 'select'
              : tag === 'button'
                ? 'button'
                : null
        if (!kind) return null
        const style = globalThis.getComputedStyle(element)
        return {
          kind,
          outlineStyle: style.outlineStyle,
          outlineWidth: Number.parseFloat(style.outlineWidth),
          outlineColor: style.outlineColor,
        }
      })
      if (!active) continue
      if (
        active.outlineStyle === 'none' ||
        !(active.outlineWidth >= 2) ||
        active.outlineColor === 'transparent' ||
        active.outlineColor === 'rgba(0, 0, 0, 0)'
      ) {
        throw new Error(
          `Forced-colors focus indicator missing on ${active.kind}: ${JSON.stringify(active)}`,
        )
      }
      if (!seen[active.kind]) {
        seen[active.kind] = true
        if (active.kind === 'select') {
          await page.keyboard.press('ArrowDown')
          await page.getByRole('listbox').waitFor({ timeout: 2_000 })
          await page.keyboard.press('Escape')
        }
        if (active.kind === 'input') {
          await page.keyboard.type('1')
          const value = await page.evaluate(() => {
            const element = globalThis.document.activeElement
            return element instanceof globalThis.HTMLInputElement ? element.value : ''
          })
          if (value === '') throw new Error('Forced-colors input did not accept keyboard input')
        }
      }
      if (seen.input && seen.select && seen.button) break
    }
    for (const kind of ['input', 'select', 'button']) {
      if (!seen[kind]) throw new Error(`Forced-colors check did not reach a focusable ${kind}`)
    }
    console.log('Forced-colors focus check: input/select/button passed')
  } finally {
    await context.close()
  }
}

async function verifyOnboardingA11y(browser) {
  const cases = [
    { name: 'desktop en light', device: DEVICES[0], locale: 'en', theme: 'light' },
    { name: 'mobile fa dark', device: DEVICES[1], locale: 'fa', theme: 'dark' },
  ]
  for (const entry of cases) {
    const context = await browser.newContext({
      ...entry.device.options,
      locale: entry.locale === 'fa' ? 'fa-IR' : 'en-US',
    })
    try {
      await context.addInitScript(
        ({ theme }) => {
          try {
            localStorage.setItem('clytrade.theme', theme)
            localStorage.setItem('clytrade.glass', 'on')
          } catch {
            // storage unavailable
          }
        },
        { theme: entry.theme },
      )
      const page = await context.newPage()
      await page.goto(BASE_URL, { waitUntil: 'load' })
      await page.locator('[data-testid="onboarding-flow"]').waitFor({ timeout: 15_000 })
      for (let step = 0; step < 5; step += 1) {
        await page.waitForFunction(
          (expected) =>
            globalThis.document
              .querySelector('[data-testid="onboarding-flow"]')
              ?.getAttribute('data-step') === String(expected),
          step,
        )
        await page.waitForTimeout(SETTLE_MS)
        const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
        const candidates = results.violations.filter((violation) =>
          FAILING_IMPACTS.includes(violation.impact),
        )
        const { failing } = partitionViolations(candidates, {
          glass: 'on',
          theme: entry.theme,
        })
        if (failing.length > 0) {
          const details = failing.flatMap((violation) => [
            `${violation.impact} ${violation.id}`,
            ...violation.nodes.map((node) => `  ${node.target.join(' ')}`),
          ])
          throw new Error(
            `Onboarding a11y violations (${entry.name}) step ${step + 1}:\n${details.join('\n')}`,
          )
        }
        if (step < 4) {
          await page.locator('[data-testid="onboarding-next"]').click()
        }
      }
      console.log(`Onboarding a11y check (${entry.name}): 5 steps passed`)
    } finally {
      await context.close()
    }
  }
}

async function main() {
  const deviceNames = filterA11yValues(
    'A11Y_DEVICE',
    process.env.A11Y_DEVICE,
    DEVICES.map((device) => device.name),
  )
  const devices = DEVICES.filter((device) => deviceNames.includes(device.name))
  const locales = filterA11yValues('A11Y_LOCALE', process.env.A11Y_LOCALE, LOCALES)
  const themes = filterA11yValues('A11Y_THEME', process.env.A11Y_THEME, THEMES)
  const glassModes = filterA11yValues('A11Y_GLASS', process.env.A11Y_GLASS, GLASS_MODES)
  if (
    devices.length === 0 ||
    locales.length === 0 ||
    themes.length === 0 ||
    glassModes.length === 0
  ) {
    throw new Error('No accessibility audit combinations selected')
  }
  console.log(
    EXTERNAL_SERVER ? `Using running server at ${BASE_URL}` : `Starting Vite on ${BASE_URL}`,
  )
  const server = EXTERNAL_SERVER ? null : startServer()
  const shutdown = () => {
    if (server && server.child.exitCode === null) server.child.kill('SIGTERM')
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
    if (server) await waitForServer(server)
    browser = await chromium.launch()
    await verifyForcedColors(browser)
    await verifyOnboardingA11y(browser)

    const totals = { audits: 0, violations: 0, excluded: 0 }
    const failures = []

    for (const device of devices) {
      console.log(
        `Auditing ${device.name}: ${locales.length} locales × ${themes.length} themes × ${glassModes.length} glass modes × ${ROUTES.length} routes`,
      )
      for (const locale of locales) {
        const context = await browser.newContext({
          ...device.options,
          locale: locale === 'fa' ? 'fa-IR' : 'en-US',
        })
        try {
          await context.addInitScript((storageKey) => {
            try {
              localStorage.setItem(storageKey, '1')
            } catch {
              // storage unavailable
            }
          }, ONBOARDING_KEY)
          const page = await context.newPage()
          if (device.name === 'mobile') {
            const coarse = await page.evaluate(
              () => globalThis.matchMedia('(pointer: coarse)').matches,
            )
            if (!coarse) throw new Error('Mobile context did not report a coarse pointer')
          }
          await seedSampleData(page, locale)

          for (const theme of themes) {
            for (const glass of glassModes) {
              await page.evaluate(
                ({ localeValue, themeValue, glassValue }) => {
                  localStorage.setItem('clytrade.language', localeValue)
                  localStorage.setItem('clytrade.theme', themeValue)
                  localStorage.setItem('clytrade.glass', glassValue)
                },
                { localeValue: locale, themeValue: theme, glassValue: glass },
              )
              await page.waitForTimeout(100)
              await page.reload({ waitUntil: 'load' })
              await page.waitForFunction(
                ({ localeValue, themeValue, glassValue }) => {
                  const root = globalThis.document.documentElement
                  return (
                    root.lang === localeValue &&
                    root.dataset.theme === themeValue &&
                    root.dataset.glass === glassValue
                  )
                },
                { localeValue: locale, themeValue: theme, glassValue: glass },
              )
              await waitForRouteReady(page)
              await auditCombo(page, device.name, locale, theme, glass, totals, failures)
            }
          }
        } finally {
          await context.close()
        }
      }
    }

    if (totals.audits === 0) {
      throw new Error('No accessibility audits were run')
    }
    if (failures.length > 0) {
      console.error(failures.join('\n'))
    }
    console.log(
      `${totals.audits} audits, ${totals.violations} unexcluded violations, ${totals.excluded} allowlisted (H-12 meta-viewport / M-39 glass light contrast)`,
    )
    if (totals.violations > 0) process.exitCode = 1
  } finally {
    if (browser) await browser.close()
    shutdown()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
