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

interface TradeMappingSnapshot {
  symbol: string
  normalizedSymbol: string
  binanceSymbol: string | null
  coingeckoId: string | null
  mappingOptOut: boolean
}

function mappingOf(record: {
  symbol: string
  binanceSymbol?: string | null
  coingeckoId?: string | null
  mappingOptOut?: boolean
}): TradeMappingSnapshot {
  return {
    symbol: record.symbol,
    normalizedSymbol: record.symbol.trim().toUpperCase(),
    binanceSymbol: record.binanceSymbol ?? null,
    coingeckoId: record.coingeckoId ?? null,
    mappingOptOut: record.mappingOptOut === true,
  }
}

function sameMapping(left: TradeMappingSnapshot, right: TradeMappingSnapshot): boolean {
  return (
    left.normalizedSymbol === right.normalizedSymbol &&
    left.binanceSymbol === right.binanceSymbol &&
    left.coingeckoId === right.coingeckoId &&
    left.mappingOptOut === right.mappingOptOut
  )
}

function normalizedTag(tag: string): string {
  return tag.trim().toLowerCase()
}

function addedTags(stored: readonly string[], original: readonly string[]): string[] {
  const originalKeys = new Set(original.map(normalizedTag))
  return stored.filter((tag) => !originalKeys.has(normalizedTag(tag)))
}

function mergeTags(base: readonly string[], extra: readonly string[]): string[] {
  const seen = new Set(base.map(normalizedTag))
  const merged = [...base]
  for (const tag of extra) {
    const key = normalizedTag(tag)
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(tag)
  }
  return merged
}

function autoCloseNoteSuffix(
  originalNotes: string | null,
  storedNotes: string | null,
): string | null {
  if (storedNotes === null) return null
  if (originalNotes === null || originalNotes === '') return storedNotes
  const prefix = `${originalNotes}\n`
  return storedNotes.startsWith(prefix) ? storedNotes.slice(prefix.length) : null
}

function mergeAutoCloseNotes(
  originalNotes: string | null,
  draftNotes: string | null,
  storedNotes: string | null,
): string | null {
  if (draftNotes === originalNotes) return storedNotes
  const suffix = autoCloseNoteSuffix(originalNotes, storedNotes)
  if (suffix === null || suffix === '') return draftNotes
  return draftNotes === null || draftNotes === '' ? suffix : `${draftNotes}\n${suffix}`
}

export async function updateTradeFromForm(
  id: string,
  draft: TradeDraft,
  original: Trade,
): Promise<Trade> {
  const parsed = tradeDraftSchema.parse(draft)
  return db.transaction('rw', db.trades, async () => {
    const existing = await db.trades.get(id)
    if (!existing) throw new Error('trade not found')

    const draftClosingChanged =
      parsed.status !== original.status ||
      parsed.exitPrice !== original.exitPrice ||
      parsed.closedAt !== original.closedAt
    const storedClosingChanged =
      existing.status !== original.status ||
      existing.exitPrice !== original.exitPrice ||
      existing.closedAt !== original.closedAt
    if (
      draftClosingChanged &&
      storedClosingChanged &&
      (parsed.status !== existing.status ||
        parsed.exitPrice !== existing.exitPrice ||
        parsed.closedAt !== existing.closedAt)
    ) {
      throw new Error('trade changed during edit')
    }

    const originalMapping = mappingOf(original)
    const draftMapping = mappingOf(parsed)
    const storedMapping = mappingOf(existing)
    const draftMappingChanged = !sameMapping(draftMapping, originalMapping)
    const storedMappingChanged = !sameMapping(storedMapping, originalMapping)
    if (draftMappingChanged && storedMappingChanged && !sameMapping(draftMapping, storedMapping)) {
      throw new Error('trade changed during edit')
    }
    const finalMapping = draftMappingChanged ? draftMapping : storedMapping

    const preserveAutoClose =
      existing.status === 'closed' &&
      original.status === 'open' &&
      parsed.status === 'open' &&
      parsed.exitPrice === null &&
      parsed.closedAt === null

    const updated = tradeSchema.parse({
      ...existing,
      ...parsed,
      ...(preserveAutoClose
        ? {
            status: existing.status,
            exitPrice: existing.exitPrice,
            closedAt: existing.closedAt,
            autoClose: false,
            tags: mergeTags(parsed.tags, addedTags(existing.tags, original.tags)),
            notes: mergeAutoCloseNotes(original.notes, parsed.notes, existing.notes),
          }
        : {}),
      symbol: finalMapping.symbol,
      binanceSymbol: finalMapping.binanceSymbol,
      coingeckoId: finalMapping.coingeckoId,
      mappingOptOut: finalMapping.mappingOptOut,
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
