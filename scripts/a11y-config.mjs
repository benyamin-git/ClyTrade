import { devices } from 'playwright'

export const THEMES = ['light', 'dark', 'oled']
export const LOCALES = ['en', 'fa']
export const GLASS_MODES = ['on', 'off']
export const FAILING_IMPACTS = ['serious', 'critical', 'moderate']
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']

export const DEVICES = [
  {
    name: 'desktop',
    options: {
      viewport: { width: 1440, height: 900 },
      colorScheme: 'dark',
      reducedMotion: 'reduce',
    },
  },
  {
    name: 'mobile',
    options: devices['Pixel 7'],
  },
]

export const ROUTES = [
  { route: '/calculations/overview', label: 'calculations' },
  { route: '/journal/overview', label: 'journal overview' },
  { route: '/journal/stats', label: 'journal stats' },
  { route: '/portfolio/overview', label: 'portfolio overview' },
  { route: '/portfolio/stats', label: 'portfolio stats' },
  { route: '/alerts/overview', label: 'alerts' },
  {
    route: '/alerts/overview',
    label: 'alerts new rule dialog',
    prepare: async (page) => {
      await page.locator('[data-testid="alerts-rules"] header button').first().click()
      await page.getByRole('dialog').waitFor({ timeout: 15_000 })
    },
  },
  {
    route: '/alerts/overview',
    label: 'alerts status details sheet',
    prepare: async (page) => {
      await page.locator('[data-testid="alerts-status-details"]').click()
      await page.getByRole('dialog').waitFor({ timeout: 15_000 })
    },
  },
  { route: '/settings/preferences', label: 'settings preferences' },
  { route: '/settings/themes', label: 'settings themes' },
  { route: '/settings/data', label: 'settings data controls' },
  { route: '/settings/documentation', label: 'settings documentation' },
  {
    route: '/settings/documentation',
    label: 'documentation guide sheet',
    prepare: async (page) => {
      await page.locator('main li button').first().click()
      await page.getByRole('dialog').waitFor({ timeout: 15_000 })
    },
  },
  {
    route: '/calculations/overview',
    label: 'calculations help sheet',
    prepare: async (page) => {
      await page.locator('main header button').first().click()
      await page.getByRole('dialog').waitFor({ timeout: 15_000 })
    },
  },
]

export const GLASS_LIGHT_CONTRAST_CLASSES = ['text-profit', 'text-loss', 'text-primary']

function nodeTextMatches(node, pattern) {
  const haystack = `${node.html ?? ''} ${(node.target ?? []).join(' ')}`
  return pattern.test(haystack)
}

function openingTag(html) {
  if (typeof html !== 'string' || !html.startsWith('<')) return ''
  let quote = ''
  for (let index = 0; index < html.length; index += 1) {
    const char = html[index]
    if (quote) {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '>') {
      return html.slice(0, index + 1)
    }
  }
  return ''
}

function ownClasses(node) {
  const match = openingTag(node.html ?? '').match(
    /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i,
  )
  const value = match?.[1] ?? match?.[2] ?? match?.[3] ?? ''
  return value.split(/\s+/).filter(Boolean)
}

export function filterA11yValues(name, value, allowed) {
  if (!value) return [...allowed]
  if (!allowed.includes(value)) {
    throw new Error(`Unknown ${name} value "${value}". Allowed: ${allowed.join(', ')}`)
  }
  return [value]
}

export function isMetaViewportAllowlisted(violation) {
  if (violation.id !== 'meta-viewport') return false
  const nodes = violation.nodes ?? []
  return (
    nodes.length > 0 &&
    nodes.every((node) =>
      nodeTextMatches(node, /meta\[name=["']viewport["']\]|<meta[^>]+viewport/i),
    )
  )
}

export function isGlassLightContrastAllowlisted(violation) {
  if (violation.id !== 'color-contrast') return false
  const nodes = violation.nodes ?? []
  return (
    nodes.length > 0 &&
    nodes.every((node) =>
      ownClasses(node).some((token) => GLASS_LIGHT_CONTRAST_CLASSES.includes(token)),
    )
  )
}

export function exclusionReason(violation, { glass, theme }) {
  if (isMetaViewportAllowlisted(violation)) return 'accepted-h12-meta-viewport'
  if (glass === 'on' && theme === 'light' && isGlassLightContrastAllowlisted(violation)) {
    return 'accepted-m39-glass-light-contrast'
  }
  return null
}

export function partitionViolations(violations, context) {
  const failing = []
  const excluded = []
  for (const violation of violations) {
    const reason = exclusionReason(violation, context)
    if (reason) excluded.push({ violation, reason })
    else failing.push(violation)
  }
  return { failing, excluded }
}
