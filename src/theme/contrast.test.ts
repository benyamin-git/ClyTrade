import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ACCENTS } from './accents'

const THEMES = ['light', 'dark', 'oled'] as const
const OPAQUE_SURFACES = [
  'md-sys-color-surface-container-lowest',
  'md-sys-color-surface-container-low',
  'md-sys-color-surface-container',
  'md-sys-color-surface-container-high',
  'md-sys-color-surface-container-highest',
] as const
const POOL_ALPHAS: Record<(typeof THEMES)[number], readonly [string, string]> = {
  light: ['0.32', '0.15'],
  dark: ['0.141', '0.05'],
  oled: ['0.09', '0.032'],
}

const GLASS_BASELINE: Record<(typeof THEMES)[number], string> = {
  light: '956b64d6eafe9605ea46081f8a39f9bde780be6ab8041083694a5dd54031f665',
  dark: '40ae4b458dd83bf642744c20944ef372494d29837b4ec714d040a9dd64e16181',
  oled: '54cd95bca248efed17797c42b770466bd2af2c62f96a3c90b70ab0edc537e81c',
}

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]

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

function accentBlockVariables(css: string, accent: string, theme: string): Map<string, string> {
  const start = css.indexOf(`[data-theme='${theme}'][data-accent='${accent}']`)
  if (start === -1) throw new Error(`missing ${accent}/${theme}`)
  const open = css.indexOf('{', start)
  const close = css.indexOf('}', open)
  return variables(css.slice(open, close))
}

function hexToRgb(hex: string): Rgb {
  const normalized = hex.trim().replace('#', '')
  const channel = (start: number) => Number.parseInt(normalized.slice(start, start + 2), 16)
  return [channel(0), channel(2), channel(4)]
}

function rgba(value: string): Rgba {
  const match = /^rgba?\(\s*([0-9.]+),\s*([0-9.]+),\s*([0-9.]+)(?:,\s*([0-9.]+))?\s*\)$/.exec(
    value.trim(),
  )
  if (!match) throw new Error(`Invalid color: ${value}`)
  return [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    match[4] === undefined ? 1 : Number(match[4]),
  ]
}

function composite(
  foreground: readonly number[],
  alpha: number,
  background: readonly number[],
): Rgb {
  const mix = (index: number) =>
    alpha * (foreground[index] ?? 0) + (1 - alpha) * (background[index] ?? 0)
  return [mix(0), mix(1), mix(2)]
}

function luminanceRgb(rgb: readonly number[]): number {
  const [red = 0, green = 0, blue = 0] = rgb.map((channel) => {
    const normalized = channel / 255
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrastRgb(foreground: readonly number[], background: readonly number[]): number {
  const lighter = Math.max(luminanceRgb(foreground), luminanceRgb(background))
  const darker = Math.min(luminanceRgb(foreground), luminanceRgb(background))
  return (lighter + 0.05) / (darker + 0.05)
}

function contrast(foreground: string, background: string): number {
  return contrastRgb(hexToRgb(foreground), hexToRgb(background))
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

describe('accent backdrop pools', () => {
  const accentsCss = read('src/theme/accents.css')

  it.each(ACCENTS)('uses the %s theme primary at the fixed pool alphas', (accent) => {
    for (const theme of THEMES) {
      const accentVars = accentBlockVariables(accentsCss, accent, theme)
      const primary = accentVars.get('md-sys-color-primary')
      expect(primary, `${accent}/${theme} primary`).toMatch(/^#[0-9a-f]{6}$/i)
      const [red, green, blue] = hexToRgb(primary ?? '')
      expect(accentVars.get('app-backdrop-pool-a')).toBe(
        `rgba(${red}, ${green}, ${blue}, ${POOL_ALPHAS[theme][0]})`,
      )
      expect(accentVars.get('app-backdrop-pool-b')).toBe(
        `rgba(${red}, ${green}, ${blue}, ${POOL_ALPHAS[theme][1]})`,
      )
    }
  })

  it.each(THEMES)('keeps the %s base theme pool equal to default blue', (theme) => {
    const themeVars = variables(read(`src/theme/themes/${theme}.css`))
    const accentVars = accentBlockVariables(accentsCss, 'blue', theme)
    expect(themeVars.get('app-backdrop-pool-a')).toBe(accentVars.get('app-backdrop-pool-a'))
    expect(themeVars.get('app-backdrop-pool-b')).toBe(accentVars.get('app-backdrop-pool-b'))
  })

  it.each(ACCENTS)('keeps %s body text at least 4.5:1 through glass in every theme', (accent) => {
    for (const theme of THEMES) {
      const themeVars = variables(read(`src/theme/themes/${theme}.css`))
      const accentVars = accentBlockVariables(accentsCss, accent, theme)
      const background = hexToRgb(themeVars.get('md-sys-color-background') ?? '')
      const panel = rgba(themeVars.get('app-glass-panel') ?? '')
      const text = [
        ['on-surface', hexToRgb(themeVars.get('md-sys-color-on-surface') ?? '')],
        ['on-surface-variant', hexToRgb(themeVars.get('md-sys-color-on-surface-variant') ?? '')],
      ] as const

      for (const token of ['app-backdrop-pool-a', 'app-backdrop-pool-b'] as const) {
        const pool = rgba(accentVars.get(token) ?? '')
        const field = composite(pool, pool[3], background)
        const surface = composite(panel, panel[3], field)
        for (const [name, color] of text) {
          expect(
            contrastRgb(color, surface),
            `${accent}/${theme}/${token} ${name}`,
          ).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })
})
