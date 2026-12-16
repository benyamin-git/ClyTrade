import type { AlertEvent, AlertEventKind, PriceAlert } from '@/data/models/price'
import { alertDedupeRowSchema } from '@/data/models/alertDedupe'
import type { Trade } from '@/data/models/trade'
import { getDataGeneration } from '@/data/coordinator'
import { db } from '@/data/db'
import {
  getAlert,
  getAlertEvent,
  importAlertEvent,
  pruneAlertEvents,
  updateAlertState,
} from '@/data/repositories/alerts.repo'
import { applyAutoClose, getTrade } from '@/data/repositories/trades.repo'
import { backgroundEventSchema, type BackgroundEvent } from './background'
import {
  ruleConfigKey,
  ruleDedupeKey,
  ruleEventLevel,
  tradeConfigKey,
  tradeDedupeKey,
  type RuleAlertKind,
  type TradeAlertKind,
} from './dedupe'

export const QUEUED_EVENT_MAX_AGE_MS = 24 * 60 * 60_000

export interface BackgroundNoteInput {
  symbol: string
  level: number
  reason: 'target' | 'stop'
  at: number
  price: number
}

export type BackgroundNote = (input: BackgroundNoteInput) => string

export interface BackgroundImportSummary {
  imported: number
  closed: number
  reviews: number
}

const HISTORY_LIMIT = 500

function hashString(value: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function boundedEventId(value: string): string {
  if (value.length <= 128) return value
  return `bg:${hashString(value)}:${hashString([...value].reverse().join(''))}`
}

interface AlertEventMeta {
  dedupeKey?: string | null
  configKey?: string | null
  ruleUpdatedAt?: number | null
}

function toAlertEvent(
  event: BackgroundEvent,
  id: string,
  kind: AlertEventKind,
  note: string | null,
  meta: AlertEventMeta = {},
): AlertEvent {
  return {
    id,
    kind,
    tradeId: event.tradeId,
    ruleId: event.ruleId,
    symbol: event.symbol,
    price: event.price,
    level: event.level,
    targetPrice: event.targetPrice,
    stopPrice: event.stopPrice,
    at: event.at,
    provider: event.provider,
    status: 'unread',
    resolution: null,
    readAt: null,
    createdAt: Date.now(),
    note,
    direction: event.tradeId !== null ? event.direction : undefined,
    ...(meta.dedupeKey !== undefined ? { dedupeKey: meta.dedupeKey } : {}),
    ...(meta.configKey !== undefined ? { configKey: meta.configKey } : {}),
    ...(meta.ruleUpdatedAt !== undefined ? { ruleUpdatedAt: meta.ruleUpdatedAt } : {}),
  }
}

function validTradeGeometry(trade: Trade): boolean {
  if (trade.stopPrice !== null) {
    if (
      trade.direction === 'long'
        ? trade.stopPrice >= trade.entryPrice
        : trade.stopPrice <= trade.entryPrice
    ) {
      return false
    }
  }
  if (trade.targetPrice !== null) {
    if (
      trade.direction === 'long'
        ? trade.targetPrice <= trade.entryPrice
        : trade.targetPrice >= trade.entryPrice
    ) {
      return false
    }
  }
  return true
}

function isTradeContextMatch(event: BackgroundEvent, trade: Trade | undefined): trade is Trade {
  if (!trade || trade.isSample === true || trade.status !== 'open') return false
  if (!validTradeGeometry(trade)) return false
  if (trade.direction !== event.direction) return false
  if (trade.targetPrice !== event.targetPrice) return false
  if (trade.stopPrice !== event.stopPrice) return false
  return true
}

function isTradeHit(event: BackgroundEvent, trade: Trade | undefined): trade is Trade {
  if (!isTradeContextMatch(event, trade)) return false
  if (event.level === null) return false
  return event.kind === 'target'
    ? event.level === trade.targetPrice
    : event.kind === 'stop'
      ? event.level === trade.stopPrice
      : false
}

function ruleMatchesEvent(rule: PriceAlert, event: BackgroundEvent): boolean {
  if (event.kind === 'stale') return true
  if (event.kind === 'level') {
    if (rule.kind !== 'price') return false
    if (rule.priceMode === 'range') return event.level === null
    return rule.level === event.level
  }
  if (event.kind === 'percent') {
    return rule.kind === 'percent' && event.level === null
  }
  return false
}

export async function importBackgroundEvents(
  events: readonly BackgroundEvent[],
  now: number,
  note: BackgroundNote,
  generation?: number,
): Promise<BackgroundImportSummary> {
  return db.transaction(
    'rw',
    [db.trades, db.priceAlerts, db.alertEvents, db.alertDedupe, db.settings],
    async () => {
      if (generation !== undefined && (await getDataGeneration()) !== generation) {
        return { imported: 0, closed: 0, reviews: 0 }
      }
      let imported = 0
      let closed = 0
      let reviews = 0

      async function recordClaim(
        key: string,
        kind: AlertEventKind,
        ownerId: string | null,
        configKey: string | null,
      ) {
        await db.alertDedupe.put(
          alertDedupeRowSchema.parse({
            key,
            kind,
            ownerId,
            createdAt: now,
            updatedAt: now,
            configKey,
          }),
        )
      }

      async function recordConflict(event: BackgroundEvent, ruleNote: string | null) {
        const inserted = await importAlertEvent(
          toAlertEvent(
            event,
            boundedEventId(`conflict:${event.id}`),
            'conflict',
            event.note ?? ruleNote,
          ),
        )
        if (inserted) reviews += 1
      }

      for (const candidate of events) {
        const parsed = backgroundEventSchema.safeParse(candidate)
        if (!parsed.success) continue
        const event = parsed.data
        const eventId = boundedEventId(event.id)

        if (await getAlertEvent(eventId)) continue

        if (event.kind === 'target' || event.kind === 'stop' || event.tradeId !== null) {
          const level = event.level
          const trade = event.tradeId === null ? undefined : await getTrade(event.tradeId)
          if (trade?.isSample === true) continue
          const fresh = now - event.at < QUEUED_EVENT_MAX_AGE_MS
          const isHit = event.kind === 'target' || event.kind === 'stop'
          const validKind = isHit || event.kind === 'gap' || event.kind === 'stale'

          if (
            !fresh ||
            !validKind ||
            !isTradeContextMatch(event, trade) ||
            (isHit ? !isTradeHit(event, trade) : level !== null)
          ) {
            await recordConflict(event, null)
            continue
          }

          const configKey = tradeConfigKey(trade)
          const tradeKind = event.kind as TradeAlertKind
          const hitKind = tradeKind === 'target' || tradeKind === 'stop'
          const dedupeKey = hitKind
            ? tradeDedupeKey(trade, tradeKind, level)
            : tradeDedupeKey(trade, tradeKind, null, event.price)
          const inserted = await importAlertEvent(
            toAlertEvent(event, eventId, tradeKind, event.note ?? null, {
              dedupeKey,
              configKey,
            }),
          )
          if (!inserted) continue
          await recordClaim(dedupeKey, tradeKind, trade.id, configKey)
          imported += 1

          if (!hitKind || level === null) continue
          if (!trade.autoClose) continue

          const applied = await applyAutoClose(trade.id, {
            level,
            at: event.at,
            direction: trade.direction,
            targetPrice: trade.targetPrice,
            stopPrice: trade.stopPrice,
            note: note({
              symbol: trade.symbol,
              level,
              reason: tradeKind,
              at: event.at,
              price: event.price,
            }),
          })
          if (applied) closed += 1
          continue
        }

        const fresh = now - event.at < QUEUED_EVENT_MAX_AGE_MS
        const rule = event.ruleId === null ? undefined : await getAlert(event.ruleId)
        if (
          !fresh ||
          !rule ||
          !ruleMatchesEvent(rule, event) ||
          (event.kind !== 'level' && event.kind !== 'percent' && event.kind !== 'stale')
        ) {
          await recordConflict(event, rule?.note ?? null)
          continue
        }
        const ruleKind: RuleAlertKind = event.kind
        const level = ruleKind === 'stale' ? null : ruleEventLevel(rule)
        const configKey = ruleConfigKey(rule)
        const dedupeKey = ruleDedupeKey(rule, ruleKind, level)
        const inserted = await importAlertEvent(
          toAlertEvent(event, eventId, event.kind, event.note ?? rule.note, {
            dedupeKey,
            configKey,
            ruleUpdatedAt: rule.updatedAt,
          }),
        )
        if (!inserted) continue
        await recordClaim(dedupeKey, event.kind, rule.id, configKey)
        imported += 1
        if (event.ruleState !== undefined && event.ruleState.ruleUpdatedAt === rule.updatedAt) {
          await updateAlertState(rule.id, {
            armed: event.ruleState.armed,
            lastPrice: event.ruleState.lastPrice,
            lastFiredAt: event.ruleState.lastFiredAt,
            referencePrice: event.ruleState.referencePrice,
            enabled: event.ruleState.enabled,
          }).catch(() => undefined)
        }
      }

      await pruneAlertEvents(HISTORY_LIMIT)
      return { imported, closed, reviews }
    },
  )
}
