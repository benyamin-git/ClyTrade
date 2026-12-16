import { describe, expect, it } from 'vitest'
import { DAYS_MS, daysToMs, msToDays } from './durationUnit'

describe('durationUnit', () => {
  it('converts days to milliseconds and back', () => {
    expect(DAYS_MS).toBe(86_400_000)
    expect(daysToMs(3)).toBe(3 * DAYS_MS)
    expect(daysToMs(0.5)).toBe(43_200_000)
    expect(msToDays(daysToMs(10))).toBe(10)
  })
})
