import { describe, expect, it } from 'vitest'
import { compareNullable, compareNumber, compareText } from './sort'

describe('sort helpers', () => {
  it('collates mixed-case Latin text in locale order', () => {
    const values = ['Zeta', 'alpha', 'Beta']
    expect([...values].sort((a, b) => compareNullable(a, b, 'asc', compareText))).toEqual([
      'alpha',
      'Beta',
      'Zeta',
    ])
    expect([...values].sort((a, b) => compareNullable(a, b, 'desc', compareText))).toEqual([
      'Zeta',
      'Beta',
      'alpha',
    ])
  })

  it('collates Persian text in alphabet order', () => {
    const values = ['ت', 'پ', 'ب', 'ا']
    expect([...values].sort(compareText)).toEqual(['ا', 'ب', 'پ', 'ت'])
  })

  it('keeps missing values last in both directions and compares numbers', () => {
    expect(compareNullable(null, 1, 'asc', compareNumber)).toBeGreaterThan(0)
    expect(compareNullable(null, 1, 'desc', compareNumber)).toBeGreaterThan(0)
    expect(compareNullable(1, null, 'asc', compareNumber)).toBeLessThan(0)
    expect(compareNumber(2, 5)).toBeLessThan(0)
    expect(compareNumber(5, 2)).toBeGreaterThan(0)
  })
})
