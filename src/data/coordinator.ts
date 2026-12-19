import { db } from './db'
import { DATA_GENERATION_KEY, type SettingRow } from './models/settings'
import type { Market } from './models/market'
import type { TradeStatus } from './models/trade'

export interface WriteGuard {
  generation?: number
  expectedMarket?: Market
  expectedAutoPrice?: boolean
  expectedStatus?: TradeStatus
  expectedSymbol?: string
  expectedBinanceSymbol?: string | null
  expectedCoingeckoId?: string | null
}

function parseGeneration(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : 1
}

export async function getDataGeneration(): Promise<number> {
  const row = await db.settings.get(DATA_GENERATION_KEY)
  return parseGeneration(row?.value)
}

export async function isDataGenerationCurrent(generation: number): Promise<boolean> {
  return (await getDataGeneration()) === generation
}

export async function setDataGeneration(next: number): Promise<void> {
  if (!Number.isInteger(next) || next < 1) {
    throw new Error('data generation must be a positive integer')
  }
  const row: SettingRow = { key: DATA_GENERATION_KEY, value: next, updatedAt: Date.now() }
  await db.settings.put(row)
}

export async function bumpDataGeneration(): Promise<number> {
  return db.transaction('rw', db.settings, async () => {
    const previous = await getDataGeneration()
    const next = previous + 1
    await setDataGeneration(next)
    return next
  })
}
