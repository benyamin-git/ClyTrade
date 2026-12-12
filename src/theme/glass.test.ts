import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_GLASS, readStoredGlass, writeStoredGlass } from './glass'

describe('glass', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.glass
  })

  it('defaults to glass on', () => {
    expect(readStoredGlass()).toBe(DEFAULT_GLASS)
  })

  it('reads a stored off preference', () => {
    localStorage.setItem('clytrade.glass', 'off')
    expect(readStoredGlass()).toBe('off')
  })

  it('reads the pre-paint choice from the document', () => {
    document.documentElement.dataset.glass = 'off'
    expect(readStoredGlass()).toBe('off')
  })

  it('ignores an unknown stored value', () => {
    localStorage.setItem('clytrade.glass', 'frosted')
    expect(readStoredGlass()).toBe(DEFAULT_GLASS)
  })

  it('writes the chosen mode', () => {
    writeStoredGlass('off')
    expect(localStorage.getItem('clytrade.glass')).toBe('off')
  })
})
