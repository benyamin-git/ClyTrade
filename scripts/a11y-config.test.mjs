import { describe, expect, it } from 'vitest'
import {
  DEVICES,
  GLASS_MODES,
  LOCALES,
  THEMES,
  exclusionReason,
  filterA11yValues,
  isGlassLightContrastAllowlisted,
} from './a11y-config.mjs'

function contrastViolation(...htmls) {
  return {
    id: 'color-contrast',
    impact: 'serious',
    nodes: htmls.map((html) => ({ html, target: ['p'] })),
  }
}

describe('a11y glass light contrast allowlist', () => {
  it('allows exact base classes on the failing element itself', () => {
    for (const html of [
      '<p class="text-primary">text</p>',
      '<span class="text-xs font-medium text-profit">+1%</span>',
      '<span class="text-loss">-1%</span>',
      "<span class='text-primary'>text</span>",
    ]) {
      expect(isGlassLightContrastAllowlisted(contrastViolation(html))).toBe(true)
    }
  })

  it('rejects a class that only appears on a descendant', () => {
    const violation = {
      id: 'color-contrast',
      nodes: [
        {
          html: '<div class="wrapper"><span class="text-primary">text</span></div>',
          target: ['div.wrapper', 'span.text-primary'],
        },
      ],
    }
    expect(isGlassLightContrastAllowlisted(violation)).toBe(false)
  })

  it('rejects prefixed, suffixed and variant class tokens', () => {
    for (const html of [
      '<p class="not-text-primary">text</p>',
      '<p class="hover:text-primary">text</p>',
      '<p class="group-hover:text-profit">text</p>',
      '<p class="text-primary/80">text</p>',
      '<p class="my-text-loss">text</p>',
      '<p data-class="text-primary">text</p>',
    ]) {
      expect(isGlassLightContrastAllowlisted(contrastViolation(html))).toBe(false)
    }
  })

  it('requires every node and the color-contrast rule', () => {
    expect(isGlassLightContrastAllowlisted(contrastViolation())).toBe(false)
    expect(isGlassLightContrastAllowlisted(contrastViolation('<p>plain</p>'))).toBe(false)
    expect(
      isGlassLightContrastAllowlisted(
        contrastViolation('<p class="text-primary">a</p>', '<p class="plain">b</p>'),
      ),
    ).toBe(false)
    expect(
      isGlassLightContrastAllowlisted({
        id: 'image-alt',
        nodes: [{ html: '<p class="text-primary">a</p>' }],
      }),
    ).toBe(false)
  })

  it('only excludes glass light allowlisted contrast from failing violations', () => {
    const allowed = contrastViolation('<p class="text-primary">a</p>')
    expect(exclusionReason(allowed, { glass: 'on', theme: 'light' })).toBe(
      'accepted-m39-glass-light-contrast',
    )
    expect(exclusionReason(allowed, { glass: 'off', theme: 'light' })).toBeNull()
    expect(exclusionReason(allowed, { glass: 'on', theme: 'dark' })).toBeNull()
    expect(
      exclusionReason(contrastViolation('<p class="not-text-primary">a</p>'), {
        glass: 'on',
        theme: 'light',
      }),
    ).toBeNull()
  })
})

describe('a11y selection overrides', () => {
  it('returns all or the selected value for known overrides', () => {
    const cases = [
      ['A11Y_DEVICE', DEVICES.map((device) => device.name)],
      ['A11Y_LOCALE', LOCALES],
      ['A11Y_THEME', THEMES],
      ['A11Y_GLASS', GLASS_MODES],
    ]
    for (const [name, allowed] of cases) {
      expect(filterA11yValues(name, '', allowed)).toEqual(allowed)
      expect(filterA11yValues(name, undefined, allowed)).toEqual(allowed)
      expect(filterA11yValues(name, allowed[0], allowed)).toEqual([allowed[0]])
      expect(filterA11yValues(name, allowed.at(-1), allowed)).toEqual([allowed.at(-1)])
    }
  })

  it('throws on unknown override values', () => {
    const cases = [
      ['A11Y_DEVICE', DEVICES.map((device) => device.name)],
      ['A11Y_LOCALE', LOCALES],
      ['A11Y_THEME', THEMES],
      ['A11Y_GLASS', GLASS_MODES],
    ]
    for (const [name, allowed] of cases) {
      expect(() => filterA11yValues(name, 'bogus', allowed)).toThrow(
        `Unknown ${name} value "bogus"`,
      )
    }
  })
})
