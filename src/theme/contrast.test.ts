import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const THEMES = ['light', 'dark', 'oled'] as const
const OPAQUE_SURFACES = [
  'md-sys-color-surface-container-lowest',
  'md-sys-color-surface-container-low',
  'md-sys-color-surface-container',
  'md-sys-color-surface-container-high',
  'md-sys-color-surface-container-highest',
] as const

const GLASS_BASELINE: Record<(typeof THEMES)[number], string> = {
  light: '956b64d6eafe9605ea46081f8a39f9bde780be6ab8041083694a5dd54031f665',
  dark: '40ae4b458dd83bf642744c20944ef372494d29837b4ec714d040a9dd64e16181',
  oled: '54cd95bca248efed17797c42b770466bd2af2c62f96a3c90b70ab0edc537e81c',
}

function read(relative: string): string {
  return readFileSync(resolve(process.cwd(), relative), 'utf8')
}

function variables(css: string): Map<string, string> {
  const result = new Map<string, string>()
  for (const match of css.matchAll(/--([a-z0-9-]+):\s*([^;]+);/gi)) {
    const name = match[1]
    const value = match[2]
    if (name && value) result.set(name, value.trim().replace(/\s+/g, ' '))
  }
  return result
}

function luminance(hex: string): number {
  const normalized = hex.trim().replace('#', '')
  const channels = [0, 2, 4].map(
    (start) => Number.parseInt(normalized.slice(start, start + 2), 16) / 255,
  )
  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0)
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background))
  const darker = Math.min(luminance(foreground), luminance(background))
  return (lighter + 0.05) / (darker + 0.05)
}

describe('theme control outline tokens', () => {
  it('maps the opaque control outline only when glass is off', () => {
    const tokens = read('src/theme/tokens.css')
    expect(tokens).toContain('--color-control-outline: var(--app-color-control-outline);')
    expect(tokens).toMatch(
      /:root\s*\{[^}]*--app-color-control-outline:\s*var\(--md-sys-color-outline-variant\);/s,
    )
    expect(tokens).toMatch(
      /:root\[data-glass='off'\]\s*\{[^}]*--app-color-control-outline:\s*var\(--app-control-outline\);/s,
    )
  })

  it.each(THEMES)(
    'keeps the %s opaque control outline at least 3:1 against surface rungs',
    (theme) => {
      const vars = variables(read(`src/theme/themes/${theme}.css`))
      const outline = vars.get('app-control-outline')
      expect(outline, `${theme} --app-control-outline`).toMatch(/^#[0-9a-f]{6}$/i)

      for (const surface of OPAQUE_SURFACES) {
        const background = vars.get(surface)
        expect(background, `${theme} --${surface}`).toMatch(/^#[0-9a-f]{6}$/i)
        const ratio = contrast(outline ?? '', background ?? '')
        expect(ratio, `${theme} --${surface}`).toBeGreaterThanOrEqual(3)
      }
    },
  )

  it.each(THEMES)('keeps %s glass tokens byte-for-byte at the approved baseline', (theme) => {
    const css = read(`src/theme/themes/${theme}.css`)
    const glass = Object.fromEntries(
      [...variables(css).entries()]
        .filter(([name]) => name.startsWith('app-glass-') || name.startsWith('app-backdrop-'))
        .sort(([left], [right]) => left.localeCompare(right)),
    )
    expect(Object.keys(glass)).toHaveLength(22)
    const digest = createHash('sha256').update(JSON.stringify(glass)).digest('hex')
    expect(digest).toBe(GLASS_BASELINE[theme])
  })

  it('restores visible focus outlines under forced colors', () => {
    const css = read('src/styles/global.css')
    expect(css).toMatch(/@media \(forced-colors: active\)[\s\S]*outline:\s*2px solid Highlight/)
    expect(css).toMatch(/@layer utilities[\s\S]*forced-colors: active/)
  })
})
