import Dexie, { type EntityTable } from 'dexie'
import { clearDatabaseBlockState, setDatabaseBlockState } from './dbBlock'
import { DEFAULT_MARKET, marketSchema } from './models/market'
import {
  type AlertEvent,
  type MarketSymbol,
  type PriceAlert,
  type PriceCacheEntry,
} from './models/price'
import type { AlertDedupeRow } from './models/alertDedupe'
import type { Asset } from './models/asset'
import type { Trade } from './models/trade'

import {
  DEFAULT_PREFERENCES,
  parsePreferences,
  PREFERENCES_KEY,
  type Preferences,
  type SettingRow,
} from './models/settings'

function isPositiveFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function clampText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function clampNullableText(value: unknown, max: number): string | null {
  return typeof value === 'string' ? value.slice(0, max) : null
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function normalizeLegacyTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of value) {
    if (typeof raw !== 'string') continue
    const tag = raw.trim().slice(0, 64)
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(tag)
    if (result.length === 100) break
  }
  return result
}

export class ClyTradeDatabase extends Dexie {
  trades!: EntityTable<Trade, 'id'>
  assets!: EntityTable<Asset, 'id'>
  settings!: EntityTable<SettingRow, 'key'>
  priceCache!: EntityTable<PriceCacheEntry, 'key'>
  marketSymbols!: EntityTable<MarketSymbol, 'id'>
  priceAlerts!: EntityTable<PriceAlert, 'id'>
  alertEvents!: EntityTable<AlertEvent, 'id'>
  alertDedupe!: EntityTable<AlertDedupeRow, 'key'>

  constructor() {
    super('clytrade')
    this.version(1).stores({
      trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
      assets: 'id, symbol, updatedAt',
      settings: 'key, updatedAt',
    })
    this.version(2)
      .stores({
        trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
        assets: 'id, symbol, updatedAt',
        settings: 'key, updatedAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('trades')
          .toCollection()
          .modify((row: { market?: string }) => {
            row.market ??= DEFAULT_MARKET
          })
        await tx
          .table('assets')
          .toCollection()
          .modify((row: { market?: string }) => {
            row.market ??= DEFAULT_MARKET
          })
        await tx
          .table('settings')
          .toCollection()
          .modify((row: SettingRow) => {
            if (row.key !== PREFERENCES_KEY) return
            if (typeof row.value !== 'object' || row.value === null) return
            const value = row.value as Partial<Preferences>
            if (marketSchema.safeParse(value.defaultMarket).success) return
            row.value = {
              ...DEFAULT_PREFERENCES,
              ...value,
              defaultMarket: DEFAULT_MARKET,
            }
            row.updatedAt = Date.now()
          })
      })
    this.version(3)
      .stores({
        trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
        assets: 'id, symbol, updatedAt',
        settings: 'key, updatedAt',
        priceCache: 'key, symbol, provider, fetchedAt',
        marketSymbols: 'id, provider, symbol, rank, updatedAt',
        priceAlerts: 'id, symbol, updatedAt, lastFiredAt',
        alertEvents: 'id, kind, tradeId, ruleId, symbol, at, status, readAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('trades')
          .toCollection()
          .modify(
            (row: {
              autoClose?: boolean
              binanceSymbol?: string | null
              coingeckoId?: string | null
            }) => {
              row.autoClose ??= false
              row.binanceSymbol ??= null
              row.coingeckoId ??= null
            },
          )
        await tx
          .table('assets')
          .toCollection()
          .modify(
            (row: {
              market?: string
              autoPrice?: boolean
              binanceSymbol?: string | null
              coingeckoId?: string | null
            }) => {
              row.autoPrice ??= row.market === 'crypto'
              row.binanceSymbol ??= null
              row.coingeckoId ??= null
            },
          )
        await tx
          .table('settings')
          .toCollection()
          .modify((row: SettingRow) => {
            if (row.key !== PREFERENCES_KEY) return
            row.value = parsePreferences(row.value)
            row.updatedAt = Date.now()
          })
      })
    this.version(4)
      .stores({
        trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
        assets: 'id, symbol, updatedAt',
        settings: 'key, updatedAt',
        priceCache: 'key, symbol, provider, fetchedAt',
        marketSymbols: 'id, provider, symbol, rank, updatedAt',
        priceAlerts: 'id, symbol, updatedAt, lastFiredAt',
        alertEvents: 'id, kind, tradeId, ruleId, symbol, at, status, readAt',
        alertDedupe: 'key, updatedAt',
      })
      .upgrade(async (tx) => {
        const now = Date.now()
        const trades = (await tx.table('trades').toArray()) as Trade[]
        for (const row of trades) {
          row.symbol = clampText(row.symbol, 64) || 'UNKNOWN'
          row.strategy = clampNullableText(row.strategy, 2000)
          row.notes = clampNullableText(row.notes, 10000)
          row.tags = normalizeLegacyTags(row.tags)
          row.binanceSymbol = clampNullableText(row.binanceSymbol, 128)
          row.coingeckoId = clampNullableText(row.coingeckoId, 128)
          row.createdAt = finiteOr(row.createdAt, now)
          row.updatedAt = finiteOr(row.updatedAt, now)
          row.openedAt = finiteOr(row.openedAt, now)
          if (!isPositiveFinite(row.entryPrice)) row.entryPrice = 1
          if (!isPositiveFinite(row.size)) row.size = 1
          if (!Number.isFinite(row.leverage) || row.leverage < 1) row.leverage = 1
          if (!Number.isFinite(row.fees) || row.fees < 0) row.fees = 0
          row.isSample =
            typeof row.id === 'string' && row.id.startsWith('sample-trade-')
              ? true
              : row.isSample === true
          row.autoClose = row.autoClose === true
          row.binanceSymbol ??= null
          row.coingeckoId ??= null
          if (!isPositiveFinite(row.stopPrice)) row.stopPrice = null
          if (!isPositiveFinite(row.targetPrice)) row.targetPrice = null
          if (row.direction === 'long') {
            if (row.stopPrice !== null && row.stopPrice >= row.entryPrice) row.stopPrice = null
            if (row.targetPrice !== null && row.targetPrice <= row.entryPrice)
              row.targetPrice = null
          } else if (row.direction === 'short') {
            if (row.stopPrice !== null && row.stopPrice <= row.entryPrice) row.stopPrice = null
            if (row.targetPrice !== null && row.targetPrice >= row.entryPrice)
              row.targetPrice = null
          }
          if (row.status === 'closed') {
            const validExit = isPositiveFinite(row.exitPrice)
            const validClosedAt = typeof row.closedAt === 'number' && Number.isFinite(row.closedAt)
            if (!validExit || !validClosedAt || row.closedAt! < row.openedAt) {
              row.status = 'open'
              row.exitPrice = null
              row.closedAt = null
              row.autoClose = false
            }
          } else if (row.status === 'open') {
            if (row.exitPrice !== null || row.closedAt !== null) {
              row.exitPrice = null
              row.closedAt = null
            }
          }
          const eligible =
            row.status === 'open' &&
            row.market === 'crypto' &&
            (row.binanceSymbol !== null || row.coingeckoId !== null) &&
            (row.stopPrice !== null || row.targetPrice !== null)
          if (!eligible) row.autoClose = false
        }
        await tx.table('trades').bulkPut(trades)

        const assets = (await tx.table('assets').toArray()) as Asset[]
        const keptAssets: Asset[] = []
        const deletedAssetIds: string[] = []
        for (const row of assets) {
          if (!isPositiveFinite(row.quantity)) {
            deletedAssetIds.push(row.id)
            continue
          }
          row.symbol = clampText(row.symbol, 64) || 'UNKNOWN'
          row.name = clampNullableText(row.name, 200)
          row.notes = clampNullableText(row.notes, 10000)
          row.binanceSymbol = clampNullableText(row.binanceSymbol, 128)
          row.coingeckoId = clampNullableText(row.coingeckoId, 128)
          row.createdAt = finiteOr(row.createdAt, now)
          row.updatedAt = finiteOr(row.updatedAt, now)
          row.priceUpdatedAt = finiteOrNull(row.priceUpdatedAt)
          row.isSample =
            typeof row.id === 'string' && row.id.startsWith('sample-asset-')
              ? true
              : row.isSample === true
          if (!isPositiveFinite(row.currentPrice)) row.currentPrice = null
          if (!Number.isFinite(row.averageCost) || row.averageCost < 0) row.averageCost = 0
          row.priceUpdatedAt =
            typeof row.priceUpdatedAt === 'number' && Number.isFinite(row.priceUpdatedAt)
              ? row.priceUpdatedAt
              : null
          row.autoPrice ??= row.market === 'crypto'
          row.binanceSymbol ??= null
          row.coingeckoId ??= null
          keptAssets.push(row)
        }
        if (deletedAssetIds.length > 0) await tx.table('assets').bulkDelete(deletedAssetIds)
        if (keptAssets.length > 0) await tx.table('assets').bulkPut(keptAssets)

        const prefRow = (await tx.table('settings').get(PREFERENCES_KEY)) as SettingRow | undefined
        if (prefRow) {
          prefRow.value = parsePreferences(prefRow.value)
          prefRow.updatedAt = now
          await tx.table('settings').put(prefRow)
        }

        const validModes = new Set(['above', 'below', 'crossing', 'range'] as const)
        const validPercentDirections = new Set(['up', 'down', 'both'] as const)
        const alerts = (await tx.table('priceAlerts').toArray()) as PriceAlert[]
        const keptAlerts: PriceAlert[] = []
        const deletedAlertIds: string[] = []
        for (const row of alerts) {
          row.symbol = clampText(row.symbol, 64) || 'UNKNOWN'
          row.binanceSymbol = clampNullableText(row.binanceSymbol, 128)
          row.coingeckoId = clampNullableText(row.coingeckoId, 128)
          row.createdAt = finiteOr(row.createdAt, now)
          row.updatedAt = finiteOr(row.updatedAt, now)
          row.lastFiredAt = finiteOrNull(row.lastFiredAt)
          const cooldown = Number.isFinite(row.cooldownMinutes)
            ? Math.round(row.cooldownMinutes)
            : 60
          row.cooldownMinutes = Math.min(1440, Math.max(15, cooldown))
          row.referencePrice = isPositiveFinite(row.referencePrice) ? row.referencePrice : null
          row.lastPrice = isPositiveFinite(row.lastPrice) ? row.lastPrice : null
          row.note = clampNullableText(row.note, 2000)
          if (typeof row.armed !== 'boolean') row.armed = true
          if (typeof row.enabled !== 'boolean') row.enabled = true
          if (!['once', 'cross-back', 'cooldown'].includes(row.repeat)) row.repeat = 'once'
          if (row.kind === 'percent') {
            row.priceMode = null
            row.level = null
            row.rangeLow = null
            row.rangeHigh = null
            if (!isPositiveFinite(row.percent)) {
              deletedAlertIds.push(row.id)
              continue
            }
            let direction = row.percentDirection
            if (direction === null || !validPercentDirections.has(direction)) {
              direction = 'up'
              row.enabled = false
            }
            if ((direction === 'down' || direction === 'both') && row.percent >= 100) {
              row.percent = 99.99
              row.enabled = false
            }
            row.percentDirection = direction
            keptAlerts.push(row)
            continue
          }
          row.kind = 'price'
          row.percent = null
          row.percentDirection = null
          const levelOk = isPositiveFinite(row.level)
          const rangeOk =
            isPositiveFinite(row.rangeLow) &&
            isPositiveFinite(row.rangeHigh) &&
            row.rangeLow < row.rangeHigh
          const requestedMode =
            row.priceMode !== null && validModes.has(row.priceMode as never) ? row.priceMode : null
          let mode = requestedMode
          if (mode === 'range') {
            if (rangeOk) {
              row.rangeLow = row.rangeLow as number
              row.rangeHigh = row.rangeHigh as number
              row.level = null
            } else if (levelOk) {
              mode = 'above'
              row.level = row.level as number
              row.rangeLow = null
              row.rangeHigh = null
            } else {
              deletedAlertIds.push(row.id)
              continue
            }
          } else if (levelOk) {
            mode = requestedMode === null || requestedMode === 'range' ? 'above' : requestedMode
            row.priceMode = mode
            row.rangeLow = null
            row.rangeHigh = null
          } else if (rangeOk) {
            mode = 'range'
            row.rangeLow = row.rangeLow as number
            row.rangeHigh = row.rangeHigh as number
            row.level = null
          } else {
            deletedAlertIds.push(row.id)
            continue
          }
          row.priceMode = mode
          keptAlerts.push(row)
        }
        if (deletedAlertIds.length > 0) await tx.table('priceAlerts').bulkDelete(deletedAlertIds)
        if (keptAlerts.length > 0) await tx.table('priceAlerts').bulkPut(keptAlerts)

        const events = (await tx.table('alertEvents').toArray()) as AlertEvent[]
        const keptEvents: AlertEvent[] = []
        const deletedEventIds: string[] = []
        for (const row of events) {
          if (typeof row.id !== 'string' || row.id.length === 0 || row.id.length > 128) {
            deletedEventIds.push(row.id)
            continue
          }
          if (!isPositiveFinite(row.price)) {
            deletedEventIds.push(row.id)
            continue
          }
          row.tradeId = clampNullableText(row.tradeId, 128)
          row.ruleId = clampNullableText(row.ruleId, 128)
          row.symbol = clampText(row.symbol, 64)
          row.at = finiteOr(row.at, now)
          row.createdAt = finiteOr(row.createdAt, now)
          row.readAt = finiteOrNull(row.readAt)
          if (row.note !== undefined) row.note = clampNullableText(row.note, 2000)
          if (row.dedupeKey !== undefined) row.dedupeKey = clampNullableText(row.dedupeKey, 512)
          if (row.configKey !== undefined) row.configKey = clampNullableText(row.configKey, 512)
          if (row.ruleUpdatedAt !== undefined) row.ruleUpdatedAt = finiteOrNull(row.ruleUpdatedAt)
          if (
            row.direction !== undefined &&
            row.direction !== 'long' &&
            row.direction !== 'short'
          ) {
            delete row.direction
          }
          if (row.level !== null && !isPositiveFinite(row.level)) row.level = null
          if (row.targetPrice !== null && !isPositiveFinite(row.targetPrice)) row.targetPrice = null
          if (row.stopPrice !== null && !isPositiveFinite(row.stopPrice)) row.stopPrice = null
          keptEvents.push(row)
        }
        if (deletedEventIds.length > 0) await tx.table('alertEvents').bulkDelete(deletedEventIds)
        if (keptEvents.length > 0) await tx.table('alertEvents').bulkPut(keptEvents)
      })
    this.version(5)
      .stores({
        trades: 'id, symbol, direction, status, openedAt, closedAt, updatedAt',
        assets: 'id, symbol, updatedAt',
        settings: 'key, updatedAt',
        priceCache: 'key, symbol, provider, fetchedAt',
        marketSymbols: 'id, provider, symbol, rank, updatedAt',
        priceAlerts: 'id, symbol, updatedAt, lastFiredAt',
        alertEvents: 'id, kind, tradeId, ruleId, symbol, at, status, readAt',
        alertDedupe: 'key, updatedAt',
      })
      .upgrade(async (tx) => {
        const alerts = (await tx.table('priceAlerts').toArray()) as PriceAlert[]
        const updatedAlerts: PriceAlert[] = []
        const deletedAlertIds: string[] = []
        for (const row of alerts) {
          if (row.kind !== 'percent') continue
          if (!isPositiveFinite(row.percent)) {
            deletedAlertIds.push(row.id)
            continue
          }
          if (
            (row.percentDirection === 'down' || row.percentDirection === 'both') &&
            row.percent >= 100
          ) {
            row.percent = 99.99
            row.enabled = false
            updatedAlerts.push(row)
          } else if (row.percent > 1000) {
            row.percent = 1000
            row.enabled = false
            updatedAlerts.push(row)
          }
        }
        if (deletedAlertIds.length > 0) await tx.table('priceAlerts').bulkDelete(deletedAlertIds)
        if (updatedAlerts.length > 0) await tx.table('priceAlerts').bulkPut(updatedAlerts)
      })
    this.on('blocked', () => {
      setDatabaseBlockState('blocked')
    })
    this.on('versionchange', () => {
      setDatabaseBlockState('versionchange')
      this.close({ disableAutoOpen: false })
    })
    this.on.ready.subscribe(() => {
      clearDatabaseBlockState()
    }, true)
  }
}

export const db = new ClyTradeDatabase()
