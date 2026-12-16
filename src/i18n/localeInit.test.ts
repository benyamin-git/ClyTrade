import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInThisContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOCALE_INIT_PLACEHOLDER, injectLocaleInit } from './localeInit'
import { injectThemeInit } from '@/theme/themeInit'

const rawHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
const injected = injectThemeInit(rawHtml)
const originalLanguages = navigator.languages

function script(): string {
  const match = /<script>([\s\S]*?)<\/script>/.exec(injected)
  if (!match?.[1]) throw new Error('pre-paint script missing')
  return match[1]
}

function setLanguages(value: readonly string[]): void {
  Object.defineProperty(navigator, 'languages', { value, configurable: true })
}

describe('locale pre-paint init', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('lang')
    document.documentElement.removeAttribute('dir')
    setLanguages(['en-US'])
  })

  afterEach(() => {
    Object.defineProperty(navigator, 'languages', {
      value: originalLanguages,
      configurable: true,
    })
  })

  it('replaces the placeholder and checks every navigator language for fa', () => {
    expect(rawHtml).toContain(LOCALE_INIT_PLACEHOLDER)
    expect(injected).not.toContain(LOCALE_INIT_PLACEHOLDER)
    setLanguages(['en-US', 'fa-IR'])
    runInThisContext(script())
    expect(document.documentElement.lang).toBe('fa')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('honours a stored language override', () => {
    localStorage.setItem('clytrade.language', 'en')
    setLanguages(['fa-IR'])
    runInThisContext(script())
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('still sets language and direction when storage is unavailable', () => {
    setLanguages(['fa-IR'])
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    runInThisContext(script())
    spy.mockRestore()
    expect(document.documentElement.lang).toBe('fa')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('injects locale init through the standalone helper too', () => {
    expect(injectLocaleInit('<script>__LOCALE_INIT__</script>')).toContain('navigator.languages')
  })
})
