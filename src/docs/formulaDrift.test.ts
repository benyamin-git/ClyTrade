import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { calculateJournalStats, buildEquityCurve } from '@/calculations/journalStats'
import { calculateTradeMetrics } from '@/calculations/tradeMetrics'
import { calculatePosition } from '@/features/calculations/logic/positionCalculator'

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8')
}

function must<T>(value: T | null, label: string): T {
  if (value === null) throw new Error(`${label} returned null`)
  return value
}

function expectGuideTokens(guide: string, tokens: readonly string[]) {
  for (const locale of ['en', 'fa']) {
    const body = read(`src/docs/${locale}/general/${guide}.md`)
    for (const token of tokens) {
      expect(body, `${locale}/${guide}.md should contain ${token}`).toContain(token)
    }
  }
}

const DAY = 86_400_000

describe('position calculator formula drift', () => {
  it('matches the worked example in both locale guides', () => {
    const result = must(
      calculatePosition({
        risk: 500,
        accountSize: 10000,
        riskPercent: null,
        entryPrice: 100,
        targetPrice: 110,
        stopPrice: 95,
        feePercent: 0.1,
        leverage: null,
        maintenanceMarginPercent: 0.5,
        winRatePercent: 50,
      }),
      'calculator',
    )

    expect(result.direction).toBe('long')
    expect(result.stopDistance).toBe(5)
    expect(result.stopDistancePercent).toBe(5)
    expect(result.targetDistance).toBe(10)
    expect(result.targetDistancePercent).toBe(10)
    expect(result.rr).toBeCloseTo(1.8845, 3)
    expect(result.recommendedRiskPercent).toBeCloseTo(2.9335, 3)
    expect(result.recommendedRiskAmount).toBeCloseTo(293.35, 2)
    expect(result.riskAmount).toBe(500)
    expect(result.riskSource).toBe('input')
    expect(result.unitSize).toBeCloseTo(96.2464, 3)
    expect(result.notional).toBeCloseTo(9624.64, 2)
    expect(result.maximumLeverage).toBe(15)
    expect(result.requiredMargin).toBeCloseTo(641.64, 2)
    expect(result.requiredMarginPercent).toBeCloseTo(6.42, 2)
    expect(result.pnl).toBeCloseTo(942.25, 2)
    expect(result.liquidationDistancePercent).toBeCloseTo(6.1667, 3)
    expect(result.liquidationPrice).toBeCloseTo(93.83, 2)
    expect(result.liquidationBeforeStop).toBe(false)
    expect(result.breakEvenWinRatePercent).toBeCloseTo(34.67, 2)
    expect(result.expectancyR).toBeCloseTo(0.4423, 3)

    expectGuideTokens('position-calculator', [
      '641.64',
      '1.88R',
      '15×',
      '96.2464',
      '942.25',
      '93.83',
      '34.67%',
      '0.44R',
    ])
  })
})

describe('journal formula drift', () => {
  const tradeA = must(
    calculateTradeMetrics({
      direction: 'long',
      entryPrice: 100,
      exitPrice: 108,
      size: 10,
      leverage: 5,
      fees: 12,
      stopPrice: 96,
      targetPrice: 110,
      openedAt: 0,
      closedAt: 2 * DAY,
      includeFees: true,
    }),
    'trade A',
  )
  const tradeB = must(
    calculateTradeMetrics({
      direction: 'short',
      entryPrice: 100,
      exitPrice: 104,
      size: 5,
      leverage: 2,
      fees: 5,
      stopPrice: 104,
      targetPrice: 90,
      openedAt: 0,
      closedAt: 4 * DAY,
      includeFees: true,
    }),
    'trade B',
  )
  const tradeC = must(
    calculateTradeMetrics({
      direction: 'long',
      entryPrice: 50,
      exitPrice: 50,
      size: 2,
      leverage: 1,
      fees: 0,
      stopPrice: 48,
      targetPrice: 60,
      openedAt: 0,
      closedAt: 6 * DAY,
      includeFees: true,
    }),
    'trade C',
  )

  it('matches the worked trades in both locale guides', () => {
    expect(tradeA.margin).toBe(200)
    expect(tradeA.grossPnl).toBe(80)
    expect(tradeA.netPnl).toBe(68)
    expect(tradeA.returnPercent).toBe(34)
    expect(tradeA.riskAmount).toBe(52)
    expect(tradeA.rMultiple).toBeCloseTo(1.3077, 3)
    expect(tradeA.plannedRiskReward).toBe(2.5)
    expect(tradeA.durationMs).toBe(2 * DAY)

    const tradeAWithoutFees = must(
      calculateTradeMetrics({
        direction: 'long',
        entryPrice: 100,
        exitPrice: 108,
        size: 10,
        leverage: 5,
        fees: 12,
        stopPrice: 96,
        targetPrice: 110,
        openedAt: 0,
        closedAt: 2 * DAY,
        includeFees: false,
      }),
      'trade A without fees in risk',
    )
    expect(tradeAWithoutFees.riskAmount).toBe(40)
    expect(tradeAWithoutFees.rMultiple).toBeCloseTo(1.7, 3)

    expect(tradeB.margin).toBe(250)
    expect(tradeB.grossPnl).toBe(-20)
    expect(tradeB.netPnl).toBe(-25)
    expect(tradeB.returnPercent).toBe(-10)
    expect(tradeB.riskAmount).toBe(25)
    expect(tradeB.rMultiple).toBeCloseTo(-1, 3)
    expect(tradeB.plannedRiskReward).toBe(2.5)

    expect(tradeC.margin).toBe(100)
    expect(tradeC.grossPnl).toBe(0)
    expect(tradeC.netPnl).toBe(0)
    expect(tradeC.returnPercent).toBe(0)
    expect(tradeC.riskAmount).toBe(4)
    expect(tradeC.rMultiple).toBe(0)
    expect(tradeC.plannedRiskReward).toBe(5)

    expectGuideTokens('journal', ['1.31', '1.70', '2.72', '33.3%', '0.10', '68', '25', '43'])
  })

  it('matches the worked stats and equity curve', () => {
    const rows = [
      { netPnl: tradeA.netPnl, rMultiple: tradeA.rMultiple, closedAt: 2 * DAY },
      { netPnl: tradeB.netPnl, rMultiple: tradeB.rMultiple, closedAt: 4 * DAY },
      { netPnl: tradeC.netPnl, rMultiple: tradeC.rMultiple, closedAt: 6 * DAY },
    ]
    const stats = calculateJournalStats(rows)

    expect(stats.trades).toBe(3)
    expect(stats.closed).toBe(3)
    expect(stats.open).toBe(0)
    expect(stats.wins).toBe(1)
    expect(stats.losses).toBe(1)
    expect(stats.breakEven).toBe(1)
    expect(stats.netPnl).toBe(43)
    expect(stats.grossProfit).toBe(68)
    expect(stats.grossLoss).toBe(25)
    expect(stats.profitFactor).toBeCloseTo(2.72, 2)
    expect(stats.winRatePercent).toBeCloseTo(33.3333, 3)
    expect(stats.averageWin).toBe(68)
    expect(stats.averageLoss).toBe(-25)
    expect(stats.averageR).toBeCloseTo(0.102564, 5)
    expect(stats.bestTrade).toBe(68)
    expect(stats.worstTrade).toBe(-25)

    const curve = buildEquityCurve(rows)
    expect(curve.map((point) => point.equity)).toEqual([68, 43, 43])
  })
})
