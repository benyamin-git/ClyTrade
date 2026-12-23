import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HOST = '127.0.0.1'
const PORT = Number(process.env.SCREENSHOTS_PORT ?? 5199)
const BASE_URL = process.env.SCREENSHOTS_URL ?? `http://${HOST}:${PORT}`
const EXTERNAL_SERVER = process.env.SCREENSHOTS_URL !== undefined
const SETTLE_MS = 900
const THEMES = ['light', 'dark', 'oled']
const LANGUAGES = ['en', 'fa']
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

const PLATFORMS = [
  {
    id: 'desktop',
    context: {
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    },
    spec: {
      slug: 'journal-stats',
      route: '/journal/stats',
      ready: (page) => page.getByTestId('journal-hero'),
      prepare: async (page, language) => {
        await page
          .getByRole('radio', { name: language === 'fa' ? 'همه' : 'All', exact: true })
          .click()
      },
    },
  },
  {
    id: 'mobile',
    context: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    },
    spec: {
      slug: 'journal-overview',
      route: '/journal/overview',
      ready: (page) => page.getByText('BTCUSDT').first(),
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

async function seedSampleData(page, language) {
  const labels = SAMPLE_LABELS[language]
  await page.goto(`${BASE_URL}/#/settings/data`, { waitUntil: 'load' })
  await page.getByRole('button', { name: labels.load }).click()
  await page.getByRole('button', { name: labels.confirm }).click()
  await page.getByText(labels.loaded).waitFor({ timeout: 10_000 })
}

async function setPreferences(page, language, theme) {
  await page.evaluate(
    async ({ language: nextLanguage, theme: nextTheme }) => {
      localStorage.setItem('clytrade.onboarding.v1', '1')
      localStorage.setItem('clytrade.theme', nextTheme)
      localStorage.setItem('clytrade.language', nextLanguage)
      const settings = await import('/src/data/repositories/settings.repo.ts')
      await settings.updatePreferences({ language: nextLanguage })
    },
    { language, theme },
  )
}

async function capture(page, platform, language, theme) {
  const spec = platform.spec
  const pageErrors = []
  const onPageError = (error) => pageErrors.push(error)
  page.on('pageerror', onPageError)
  try {
    await setPreferences(page, language, theme)
    await page.goto(`${BASE_URL}/?shot=${language}-${theme}#${spec.route}`, {
      waitUntil: 'load',
    })
    await spec.ready(page).waitFor({ timeout: 15_000 })
    if (spec.prepare) await spec.prepare(page, language)
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    await page.waitForTimeout(SETTLE_MS)
    if (pageErrors.length > 0) {
      throw new Error(`Page error on ${spec.route}: ${pageErrors[0].message}`)
    }
    const dir = path.join(
      ROOT,
      'screenshots',
      ...(language === 'en' ? [] : [language]),
      platform.id,
    )
    await mkdir(dir, { recursive: true })
    const file = path.join(dir, `${spec.slug}-${theme}.png`)
    await page.screenshot({ path: file, animations: 'disabled' })
    console.log(`  saved ${path.relative(ROOT, file)}`)
  } finally {
    page.off('pageerror', onPageError)
  }
}

async function main() {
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
    let count = 0
    for (const platform of PLATFORMS) {
      const context = await browser.newContext({
        ...platform.context,
        colorScheme: 'dark',
        reducedMotion: 'reduce',
      })
      await context.addInitScript(() => {
        try {
          localStorage.setItem('clytrade.onboarding.v1', '1')
        } catch {
          // storage unavailable
        }
      })
      const page = await context.newPage()
      await page.goto(BASE_URL, { waitUntil: 'load' })
      for (const language of LANGUAGES) {
        await setPreferences(page, language, THEMES[0])
        console.log(`Loading sample data (${language})`)
        await seedSampleData(page, language)
        for (const theme of THEMES) {
          await capture(page, platform, language, theme)
          count += 1
        }
      }
      await context.close()
    }
    console.log(`Done: ${count} screenshots`)
  } finally {
    if (browser) await browser.close()
    shutdown()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
