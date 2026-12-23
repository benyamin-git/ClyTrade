import { describe, expect, it } from 'vitest'
import { calculatePosition, type PositionCalculatorInput } from './positionCalculator'

const base: PositionCalculatorInput = {
  risk: 100,
  accountSize: 1000,
  entryPrice: 100,
  targetPrice: 115,
  stopPrice: 95,
  feePercent: 0.1,
  leverage: 10,
  maintenanceMarginPercent: 0.5,
  winRatePercent: 50,
}

describe('calculatePosition', () => {
  it('computes every long result with fees split per side', () => {
    const result = calculatePosition(base)

    expect(result?.direction).toBe('long')
    expect(result?.unitSize).toBeCloseTo(19.249278, 6)
    expect(result?.notional).toBeCloseTo(1924.927815, 6)
    expect(result?.requiredMargin).toBeCloseTo(192.492782, 6)
    expect(result?.requiredMarginPercent).toBeCloseTo(19.249278, 6)
    expect(result?.maximumLeverage).toBe(15)
    expect(result?.stopDistance).toBe(5)
    expect(result?.stopDistancePercent).toBe(5)
    expect(result?.targetDistance).toBe(15)
    expect(result?.targetDistancePercent).toBe(15)
    expect(result?.rr).toBeCloseTo(2.8460058, 6)
    expect(result?.pnl).toBeCloseTo(284.600577, 6)
    expect(result?.liquidationDistance).toBeCloseTo(9.5, 10)
    expect(result?.liquidationDistancePercent).toBe(9.5)
    expect(result?.liquidationPrice).toBe(90.5)
    expect(result?.liquidationBeforeStop).toBe(false)
    expect(result?.breakEvenWinRatePercent).toBeCloseTo(26.001, 3)
    expect(result?.expectancyR).toBeCloseTo(0.923003, 6)
  })

  it('mirrors the maths for a short without fees', () => {
    const result = calculatePosition({
      risk: 50,
      accountSize: 1000,
      entryPrice: 100,
      targetPrice: 90,
      stopPrice: 105,
      feePercent: 0,
      leverage: 5,
      maintenanceMarginPercent: 1,
      winRatePercent: 40,
    })

    expect(result?.direction).toBe('short')
    expect(result?.unitSize).toBe(10)
    expect(result?.notional).toBe(1000)
    expect(result?.requiredMargin).toBe(200)
    expect(result?.requiredMarginPercent).toBe(20)
    expect(result?.maximumLeverage).toBe(10)
    expect(result?.rr).toBe(2)
    expect(result?.pnl).toBe(100)
    expect(result?.liquidationDistance).toBe(19)
    expect(result?.liquidationDistancePercent).toBe(19)
    expect(result?.liquidationPrice).toBe(119)
    expect(result?.breakEvenWinRatePercent).toBeCloseTo(33.3333, 4)
    expect(result?.expectancyR).toBeCloseTo(0.2, 10)
  })

  it('returns only the results the available inputs support', () => {
    const result = calculatePosition({
      risk: 100,
      accountSize: 1000,
      entryPrice: 100,
      targetPrice: null,
      stopPrice: 95,
      feePercent: 0.1,
      leverage: null,
      maintenanceMarginPercent: null,
      winRatePercent: null,
    })

    expect(result?.direction).toBe('long')
    expect(result?.unitSize).toBeCloseTo(19.249278, 6)
    expect(result?.notional).toBeCloseTo(1924.927815, 6)
    expect(result?.stopDistance).toBe(5)
    expect(result?.requiredMargin).toBeNull()
    expect(result?.requiredMarginPercent).toBeNull()
    expect(result?.maximumLeverage).toBeNull()
    expect(result?.rr).toBeNull()
    expect(result?.pnl).toBeNull()
    expect(result?.liquidationDistance).toBeNull()
    expect(result?.liquidationDistancePercent).toBeNull()
    expect(result?.liquidationPrice).toBeNull()
    expect(result?.breakEvenWinRatePercent).toBeNull()
    expect(result?.expectancyR).toBeNull()
  })

  it('infers direction from the target when there is no stop', () => {
    const result = calculatePosition({
      risk: null,
      accountSize: null,
      entryPrice: 100,
      targetPrice: 120,
      stopPrice: null,
      feePercent: null,
      leverage: 10,
      maintenanceMarginPercent: 0.5,
      winRatePercent: null,
    })

    expect(result?.direction).toBe('long')
    expect(result?.targetDistance).toBe(20)
    expect(result?.targetDistancePercent).toBe(20)
    expect(result?.liquidationDistance).toBeCloseTo(9.5, 10)
    expect(result?.liquidationDistancePercent).toBe(9.5)
    expect(result?.liquidationPrice).toBe(90.5)
    expect(result?.unitSize).toBeNull()
  })

  it('allows a zero long liquidation price at one-times leverage', () => {
    const result = calculatePosition({
      ...base,
      leverage: 1,
      maintenanceMarginPercent: 0,
    })

    expect(result?.liquidationDistance).toBe(100)
    expect(result?.liquidationDistancePercent).toBe(100)
    expect(result?.liquidationPrice).toBe(0)
  })

  it('ignores a target on the wrong side of the entry', () => {
    const result = calculatePosition({ ...base, targetPrice: 90 })

    expect(result?.rr).toBeNull()
    expect(result?.pnl).toBeNull()
    expect(result?.stopDistance).toBe(5)
  })

  it('treats a zero risk budget as no position size', () => {
    const result = calculatePosition({ ...base, risk: 0 })

    expect(result?.unitSize).toBeNull()
    expect(result?.notional).toBeNull()
    expect(result?.rr).toBeCloseTo(2.8460058, 6)
  })

  it.each([
    [45, 2, 2.1875],
    [50, 2, 3.125],
    [60, 2, 5],
    [40, 3, 2.5],
    [55, 1.5, 3.125],
    [50, 1, 0],
    [45, 2.5, 2.875],
  ])('recommends %s%% risk at a %s%% win rate and %sR', (winRate, rr, expected) => {
    const result = calculatePosition({
      risk: 100,
      accountSize: null,
      entryPrice: 100,
      stopPrice: 95,
      targetPrice: 100 + rr * 5,
      feePercent: 0,
      leverage: null,
      maintenanceMarginPercent: null,
      winRatePercent: winRate,
    })

    expect(result?.recommendedRiskPercent).toBeCloseTo(expected, 2)
  })

  it('leaves the recommended risk empty without a win rate or target', () => {
    expect(calculatePosition({ ...base, winRatePercent: null })?.recommendedRiskPercent).toBeNull()
    expect(calculatePosition({ ...base, targetPrice: null })?.recommendedRiskPercent).toBeNull()
  })

  it('sizes from the recommended risk when the risk input is empty', () => {
    const result = calculatePosition({ ...base, risk: null, leverage: null })

    expect(result?.recommendedRiskPercent).toBeCloseTo(4.0539398, 6)
    expect(result?.recommendedRiskAmount).toBeCloseTo(40.539398, 6)
    expect(result?.unitSize).toBeCloseTo(7.8035415, 6)
    expect(result?.notional).toBeCloseTo(780.354149, 6)
    expect(result?.requiredMargin).toBeCloseTo(52.02361, 5)
    expect(result?.requiredMarginPercent).toBeCloseTo(5.202361, 5)
  })

  it('cannot size from the recommended risk without an account size', () => {
    expect(calculatePosition({ ...base, risk: null, accountSize: null })?.unitSize).toBeNull()
    expect(
      calculatePosition({ ...base, risk: null, accountSize: null })?.recommendedRiskAmount,
    ).toBeNull()
    expect(calculatePosition({ ...base, risk: null, winRatePercent: null })?.unitSize).toBeNull()
  })

  it('reports required margin as a share of the account', () => {
    expect(calculatePosition(base)?.requiredMarginPercent).toBeCloseTo(19.249278, 6)
    expect(calculatePosition({ ...base, accountSize: null })?.requiredMarginPercent).toBeNull()
    expect(calculatePosition({ ...base, accountSize: 0 })?.requiredMarginPercent).toBeNull()
  })

  it('uses the maximum leverage when the leverage input is empty', () => {
    const result = calculatePosition({ ...base, leverage: null })

    expect(result?.maximumLeverage).toBe(15)
    expect(result?.requiredMargin).toBeCloseTo(128.328521, 6)
    expect(result?.liquidationDistancePercent).toBeCloseTo(100 / 15 - 0.5, 10)
    expect(result?.liquidationPrice).toBeCloseTo(93.833333, 6)
  })

  it('uses a manual leverage for results and still reports the maximum', () => {
    const result = calculatePosition(base)

    expect(result?.maximumLeverage).toBe(15)
    expect(result?.requiredMargin).toBeCloseTo(192.492782, 6)
    expect(result?.liquidationDistancePercent).toBe(9.5)
    expect(result?.liquidationBeforeStop).toBe(false)
    expect(calculatePosition({ ...base, leverage: 20 })?.liquidationBeforeStop).toBe(true)
    expect(calculatePosition({ ...base, leverage: 300 })?.liquidationBeforeStop).toBe(true)
  })

  it.each([
    [5, 0.5, 15],
    [3.75, 0.5, 20],
    [10, 0.5, 5],
    [2, 0.5, 30],
    [0.1, 0, 830],
    [20, 0.5, 1],
  ])('suggests %s%% stop at %s%% maintenance as %s×', (stopPercent, maintenance, expected) => {
    const entryPrice = 100
    const result = calculatePosition({
      ...base,
      entryPrice,
      stopPrice: entryPrice - stopPercent,
      targetPrice: null,
      leverage: null,
      maintenanceMarginPercent: maintenance,
    })

    expect(result?.maximumLeverage).toBe(expected)
    expect(result?.liquidationDistancePercent).toBeGreaterThanOrEqual(stopPercent * 1.2 - 1e-9)
  })

  it.each([
    ['no entry', { ...base, entryPrice: null }],
    ['zero entry', { ...base, entryPrice: 0 }],
    ['negative account size', { ...base, accountSize: -1 }],
    ['negative stop', { ...base, stopPrice: -1 }],
    ['negative fee', { ...base, feePercent: -0.1 }],
    ['fee above 100 percent', { ...base, feePercent: 100.1 }],
    ['leverage below one', { ...base, leverage: 0.5 }],
    ['negative maintenance margin', { ...base, maintenanceMarginPercent: -1 }],
    ['win rate above 100', { ...base, winRatePercent: 101 }],
  ])('returns null for %s', (_label, input) => {
    expect(calculatePosition(input)).toBeNull()
  })
})

describe('calculatePosition risk fallbacks and fee unknown', () => {
  it('uses risk input, then account risk percent, then Kelly', () => {
    const input = { ...base, riskPercent: 2, winRatePercent: 50 }
    const byInput = calculatePosition({ ...input, risk: 100 })
    expect(byInput).toMatchObject({ riskAmount: 100, riskSource: 'input' })

    const byPreference = calculatePosition({ ...input, risk: null })
    expect(byPreference?.riskAmount).toBeCloseTo(20, 6)
    expect(byPreference?.riskSource).toBe('preference')

    const byKelly = calculatePosition({ ...input, risk: null, riskPercent: null })
    expect(byKelly?.riskAmount).toBeCloseTo(40.539398, 5)
    expect(byKelly?.riskSource).toBe('kelly')

    const unavailable = calculatePosition({ ...input, risk: null, accountSize: null })
    expect(unavailable?.riskAmount).toBeNull()
    expect(unavailable?.riskSource).toBeNull()
  })

  it('hides fee-dependent outputs when fee is null', () => {
    const result = calculatePosition({ ...base, feePercent: null })
    expect(result?.direction).toBe('long')
    expect(result?.stopDistance).toBe(5)
    expect(result?.targetDistance).toBe(15)
    expect(result?.maximumLeverage).toBe(15)
    expect(result?.liquidationPrice).toBe(90.5)
    expect(result?.rr).toBeNull()
    expect(result?.pnl).toBeNull()
    expect(result?.unitSize).toBeNull()
    expect(result?.notional).toBeNull()
    expect(result?.requiredMargin).toBeNull()
    expect(result?.requiredMarginPercent).toBeNull()
    expect(result?.recommendedRiskPercent).toBeNull()
    expect(result?.recommendedRiskAmount).toBeNull()
    expect(result?.breakEvenWinRatePercent).toBeNull()
    expect(result?.expectancyR).toBeNull()
  })

  it('returns no distance for an equal-entry stop', () => {
    const result = calculatePosition({ ...base, targetPrice: 120, stopPrice: 100 })
    expect(result?.direction).toBe('long')
    expect(result?.stopDistance).toBeNull()
    expect(result?.stopDistancePercent).toBeNull()
    expect(result?.maximumLeverage).toBeNull()
    expect(result?.rr).toBeNull()
    expect(result?.targetDistance).toBe(20)
  })

  it('keeps all outputs finite or null', () => {
    const result = calculatePosition({
      ...base,
      risk: null,
      accountSize: null,
      riskPercent: null,
      feePercent: null,
      maintenanceMarginPercent: null,
      targetPrice: 90,
      stopPrice: 105,
    })
    for (const value of Object.values(result ?? {})) {
      if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true)
    }
  })

  it('hides RR, break-even and expectancy when fees exceed the target reward', () => {
    const result = calculatePosition({ ...base, feePercent: 20 })

    expect(result).not.toBeNull()
    expect(result?.rr).toBeNull()
    expect(result?.breakEvenWinRatePercent).toBeNull()
    expect(result?.expectancyR).toBeNull()
    expect(result?.recommendedRiskPercent).toBeNull()
    expect(result?.pnl).toBeLessThan(0)
  })

  it('keeps RR, break-even, expectancy and Kelly finite for extreme prices', () => {
    for (const variant of [
      { risk: 100, accountSize: 1000 },
      { risk: null, accountSize: 1000, riskPercent: 1 },
      { risk: null, accountSize: 1000, riskPercent: null },
      { risk: null, accountSize: null, riskPercent: null },
    ]) {
      const result = calculatePosition({
        ...variant,
        entryPrice: 1e-200,
        stopPrice: 5e-201,
        targetPrice: 1e300,
        feePercent: 0,
        leverage: 10,
        maintenanceMarginPercent: 0.5,
        winRatePercent: 50,
      })

      expect(result).not.toBeNull()
      expect(result?.rr).toBeNull()
      expect(result?.breakEvenWinRatePercent).toBeNull()
      expect(result?.expectancyR).toBeNull()
      expect(result?.recommendedRiskPercent).toBeNull()
      for (const value of Object.values(result ?? {})) {
        if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true)
      }
    }
  })

  it('keeps RR and edge outputs non-negative and bounded for fees up to 100%', () => {
    for (const feePercent of [0, 0.1, 1, 10, 50, 99, 100]) {
      for (const targetPrice of [100.1, 105, 115, 200]) {
        for (const stopPrice of [99.9, 95, 50]) {
          const result = calculatePosition({ ...base, feePercent, targetPrice, stopPrice })
          expect(result).not.toBeNull()
          if (result?.rr !== null && result?.rr !== undefined) {
            expect(result.rr).toBeGreaterThanOrEqual(0)
          }
          if (result?.breakEvenWinRatePercent !== null) {
            expect(result?.breakEvenWinRatePercent).toBeGreaterThanOrEqual(0)
            expect(result?.breakEvenWinRatePercent).toBeLessThanOrEqual(100)
          }
          if (result?.expectancyR !== null) {
            expect(result?.expectancyR).toBeGreaterThanOrEqual(-1)
          }
          for (const value of Object.values(result ?? {})) {
            if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true)
          }
        }
      }
    }
  })
})
