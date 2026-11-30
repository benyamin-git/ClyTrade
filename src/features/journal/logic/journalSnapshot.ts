import { calculateJournalStats, type JournalStats } from '@/calculations/journalStats'
import type { TradeRow } from './tradeRows'

export interface JournalSnapshot {
  stats: JournalStats
  openRisk: number
  openPositions: number
  openWithoutStop: number
}

export function calculateJournalSnapshot(rows: readonly TradeRow[]): JournalSnapshot {
  const stats = calculateJournalStats(
    rows.map((row) => ({
      netPnl: row.metrics?.netPnl ?? null,
      rMultiple: row.metrics?.rMultiple ?? null,
      closedAt: row.trade.closedAt,
    })),
  )

  let openRisk = 0
  let openPositions = 0
  let openWithoutStop = 0

  for (const row of rows) {
    if (row.trade.exitPrice !== null) continue
    if (row.trade.stopPrice === null) {
      openWithoutStop += 1
      continue
    }
    openPositions += 1
    openRisk += row.metrics?.riskAmount ?? 0
  }

  return { stats, openRisk, openPositions, openWithoutStop }
}
