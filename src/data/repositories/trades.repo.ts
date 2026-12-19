import { newId } from '@/lib/id'
import { getDataGeneration, type WriteGuard } from '../coordinator'
import { db } from '../db'
import { tradeDraftSchema, tradeSchema, type Trade, type TradeDraft } from '../models/trade'

export const AUTO_CLOSED_TAG = 'auto-closed'

export interface AutoCloseInput {
  level: number
  at: number
  note: string
  direction: Trade['direction']
  targetPrice: number | null
  stopPrice: number | null
}

export async function listTrades(): Promise<Trade[]> {
  return db.trades.orderBy('openedAt').reverse().toArray()
}

export async function getTrade(id: string): Promise<Trade | undefined> {
  return db.trades.get(id)
}

export async function createTrade(draft: TradeDraft): Promise<Trade> {
  const parsed = tradeDraftSchema.parse(draft)
  const now = Date.now()
  const trade: Trade = {
    ...parsed,
    id: newId(),
    isSample: parsed.isSample === true,
    createdAt: now,
    updatedAt: now,
  }
  await db.trades.add(trade)
  return trade
}

export async function updateTrade(
  id: string,
  patch: Partial<TradeDraft>,
  guard?: WriteGuard,
): Promise<Trade> {
  if (Object.values(patch).some((value) => value === undefined)) {
    throw new Error('trade patch contains undefined')
  }
  return db.transaction('rw', db.trades, db.settings, async () => {
    const existing = await db.trades.get(id)
    if (!existing) throw new Error('trade not found')
    if (guard) {
      if (guard.generation !== undefined && (await getDataGeneration()) !== guard.generation) {
        throw new Error('stale data generation')
      }
      if (guard.expectedMarket !== undefined && existing.market !== guard.expectedMarket) {
        throw new Error('trade market changed')
      }
      if (guard.expectedStatus !== undefined && existing.status !== guard.expectedStatus) {
        throw new Error('trade status changed')
      }
      if (guard.expectedSymbol !== undefined && existing.symbol !== guard.expectedSymbol) {
        throw new Error('trade symbol changed')
      }
      if (
        (guard.expectedBinanceSymbol !== undefined &&
          existing.binanceSymbol !== guard.expectedBinanceSymbol) ||
        (guard.expectedCoingeckoId !== undefined &&
          existing.coingeckoId !== guard.expectedCoingeckoId)
      ) {
        throw new Error('trade mapping changed')
      }
    }
    const updated = tradeSchema.parse({
      ...existing,
      ...patch,
      isSample: existing.isSample === true,
      updatedAt: Date.now(),
    })
    await db.trades.put(updated)
    return updated
  })
}

export async function applyAutoClose(tradeId: string, input: AutoCloseInput): Promise<boolean> {
  return db.transaction('rw', db.trades, async () => {
    const existing = await db.trades.get(tradeId)
    if (!existing || existing.status !== 'open') return false
    if (
      existing.direction !== input.direction ||
      existing.targetPrice !== input.targetPrice ||
      existing.stopPrice !== input.stopPrice
    ) {
      return false
    }
    const tags = existing.tags.includes(AUTO_CLOSED_TAG)
      ? existing.tags
      : [...existing.tags, AUTO_CLOSED_TAG]
    const notes = existing.notes ? `${existing.notes}\n${input.note}` : input.note
    const updated = tradeSchema.parse({
      ...existing,
      status: 'closed',
      exitPrice: input.level,
      closedAt: input.at,
      tags,
      notes,
      isSample: existing.isSample === true,
      updatedAt: Date.now(),
    })
    await db.trades.put(updated)
    return true
  })
}

export async function deleteTrade(id: string): Promise<void> {
  await db.trades.delete(id)
}

export async function replaceAllTrades(trades: Trade[]): Promise<void> {
  const parsed = trades.map((trade) => tradeSchema.parse(trade))
  await db.transaction('rw', db.trades, async () => {
    await db.trades.clear()
    if (parsed.length > 0) await db.trades.bulkAdd(parsed)
  })
}

export async function mergeTrades(trades: Trade[]): Promise<void> {
  if (trades.length === 0) return
  const parsed = trades.map((trade) => tradeSchema.parse(trade))
  await db.trades.bulkPut(parsed)
}

export async function clearTrades(): Promise<void> {
  await db.trades.clear()
}
