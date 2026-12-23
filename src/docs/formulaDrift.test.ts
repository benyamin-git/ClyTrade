import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { calculateJournalStats, buildEquityCurve } from '@/calculations/journalStats'
import {
  buildAllocation,
  calculateAssetMetrics,
  calculatePortfolioTotals,
} from '@/calculations/portfolioMetrics'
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

function expectGuideStructure(
  guide: string,
  required: readonly string[],
  localeRequired: Partial<Record<'en' | 'fa', readonly string[]>> = {},
) {
  for (const locale of ['en', 'fa'] as const) {
    const body = read(`src/docs/${locale}/general/${guide}.md`)
    expect(body, `${locale}/${guide}.md should have display formula blocks`).toMatch(
      /\$\$[\s\S]+?\$\$/,
    )
    for (const token of [...required, ...(localeRequired[locale] ?? [])]) {
      expect(body, `${locale}/${guide}.md should contain ${token}`).toContain(token)
    }
  }
}

const DAY = 86_400_000

describe('guide formula and legend structure', () => {
  it('keeps calculation formula and assumption structure in both locales', () => {
    expectGuideStructure(
      'calculations',
      [
        'fee =',
        'stopD',
        'stopD\\%',
        'targetD',
        'loss =',
        'rr',
        'beWin\\%',
        'expR',
        'maxLev',
        'liqD\\%',
        'recRisk\\%',
      ],
      {
        en: ['## Formulas', '## Assumptions'],
        fa: ['## فرمول‌ها', '## فرض‌ها'],
      },
    )
  })

  it('keeps journal formula and legend structure in both locales', () => {
    expectGuideStructure(
      'journal',
      [
        'margin =',
        'grossPnl =',
        'netPnl =',
        'riskAmount =',
        'rMultiple =',
        'plannedRiskReward =',
        'winRatePercent =',
        'profitFactor =',
        'includeFees',
        '| ---',
      ],
      {
        en: ['## Formulas', '## Worked example', '| Symbol', '| Meaning'],
        fa: ['## فرمول‌ها', '## مثال عددی', '| نماد', '| معنا'],
      },
    )
  })

  it('keeps portfolio formula and legend structure in both locales', () => {
    expectGuideStructure(
      'portfolio',
      [
        'price =',
        'cost =',
        'value =',
        'pnl =',
        'pnlPercent',
        'totalsCost =',
        'totalsValue =',
        'totalsPnl =',
        'sharePercent',
        '| ---',
      ],
      {
        en: ['## Formulas', '## Worked example', '| Symbol', '| Meaning'],
        fa: ['## فرمول‌ها', '## مثال عددی', '| نماد', '| معنا'],
      },
    )
  })
})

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

    expectGuideTokens('calculations', [
      '641.64',
      '1.88RR',
      '15×',
      '96.2464',
      '942.25',
      '93.83',
      '34.67%',
      '0.44R',
    ])
  })

  it('matches Kelly sizing, blank-fee hiding and the leverage edge', () => {
    const base = {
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
    }

    const kelly = must(calculatePosition({ ...base, risk: null }), 'kelly fallback')
    expect(kelly.riskSource).toBe('kelly')
    expect(kelly.riskAmount).toBeCloseTo(293.35, 2)
    expect(kelly.unitSize).toBeCloseTo(56.4673, 3)

    const blankFee = must(calculatePosition({ ...base, feePercent: null }), 'blank fee')
    expect(blankFee.rr).toBeNull()
    expect(blankFee.recommendedRiskPercent).toBeNull()
    expect(blankFee.breakEvenWinRatePercent).toBeNull()
    expect(blankFee.expectancyR).toBeNull()
    expect(blankFee.stopDistance).toBe(5)
    expect(blankFee.maximumLeverage).toBe(15)

    const hedged = must(calculatePosition({ ...base, stopPrice: 1 }), 'leverage edge')
    expect(hedged.maximumLeverage).toBeNull()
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

    expectGuideTokens('journal', ['1.31', '**1.7**', '2.72', '33.3%', '**0.1**', '68', '25', '43'])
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

describe('portfolio formula drift', () => {
  const btcInput = { quantity: 0.5, averageCost: 60000, currentPrice: 70000 }
  const ethInput = { quantity: 2, averageCost: 2000, currentPrice: 1500 }
  const solInput = { quantity: 10, averageCost: 100, currentPrice: null }
  const assets = [btcInput, ethInput, solInput]

  it('matches the worked example in both locale guides', () => {
    const btc = must(calculateAssetMetrics(btcInput), 'BTC')
    const eth = must(calculateAssetMetrics(ethInput), 'ETH')
    const sol = must(calculateAssetMetrics(solInput), 'SOL')

    expect(btc.cost).toBe(30000)
    expect(btc.value).toBe(35000)
    expect(btc.pnl).toBe(5000)
    expect(btc.pnlPercent).toBeCloseTo(16.6667, 3)
    expect(btc.hasCurrentPrice).toBe(true)

    expect(eth.cost).toBe(4000)
    expect(eth.value).toBe(3000)
    expect(eth.pnl).toBe(-1000)
    expect(eth.pnlPercent).toBe(-25)
    expect(eth.hasCurrentPrice).toBe(true)

    expect(sol.price).toBe(100)
    expect(sol.cost).toBe(1000)
    expect(sol.value).toBe(1000)
    expect(sol.pnl).toBe(0)
    expect(sol.pnlPercent).toBe(0)
    expect(sol.hasCurrentPrice).toBe(false)

    const totals = calculatePortfolioTotals(assets)
    expect(totals.assets).toBe(3)
    expect(totals.cost).toBe(35000)
    expect(totals.value).toBe(39000)
    expect(totals.pnl).toBe(4000)
    expect(totals.pnlPercent).toBeCloseTo(11.4286, 3)

    const allocation = buildAllocation(assets)
    expect(allocation.map((slice) => slice.index)).toEqual([0, 1, 2])
    expect(allocation.map((slice) => slice.value)).toEqual([35000, 3000, 1000])
    expect(allocation[0]?.sharePercent).toBeCloseTo(89.7436, 3)
    expect(allocation[1]?.sharePercent).toBeCloseTo(7.6923, 3)
    expect(allocation[2]?.sharePercent).toBeCloseTo(2.5641, 3)

    expectGuideTokens('portfolio', ['16.67%', '89.74%', '7.69%', '2.56%', '39,000', '11.43%'])
  })
})
