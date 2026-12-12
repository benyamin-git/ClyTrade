import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_FONT, readStoredFont, writeStoredFont } from './fonts'

describe('fonts', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.font
  })

  it('defaults to the app font', () => {
    expect(readStoredFont()).toBe(DEFAULT_FONT)
  })

  it('reads a stored system font', () => {
    localStorage.setItem('clytrade.font', 'system')
    expect(readStoredFont()).toBe('system')
  })

  it('reads the pre-paint font from the document', () => {
    document.documentElement.dataset.font = 'system'
    expect(readStoredFont()).toBe('system')
  })

  it('ignores an unknown stored value', () => {
    localStorage.setItem('clytrade.font', 'mono')
    expect(readStoredFont()).toBe(DEFAULT_FONT)
  })

  it('writes the chosen font', () => {
    writeStoredFont('system')
    expect(localStorage.getItem('clytrade.font')).toBe('system')
  })
})
