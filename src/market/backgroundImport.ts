import type { AlertEvent, AlertEventKind, PriceAlert } from '@/data/models/price'
import type { Trade } from '@/data/models/trade'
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

function toAlertEvent(
  event: BackgroundEvent,
  id: string,
  kind: AlertEventKind,
  note: string | null,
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
    direction: event.kind === 'target' || event.kind === 'stop' ? event.direction : undefined,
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

function isTradeHit(event: BackgroundEvent, trade: Trade | undefined): trade is Trade {
  if (!trade || trade.isSample === true || trade.status !== 'open') return false
  if (!validTradeGeometry(trade)) return false
  if (trade.direction !== event.direction) return false
  if (trade.targetPrice !== event.targetPrice) return false
  if (trade.stopPrice !== event.stopPrice) return false
  if (event.level === null) return false
  return event.kind === 'target'
    ? event.level === trade.targetPrice
    : event.level === trade.stopPrice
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
): Promise<BackgroundImportSummary> {
  return db.transaction(
    'rw',
    [db.trades, db.priceAlerts, db.alertEvents, db.alertDedupe],
    async () => {
      let imported = 0
      let closed = 0
      let reviews = 0

      async function recordConflict(event: BackgroundEvent, ruleNote: string | null) {
        const inserted = await importAlertEvent(
          toAlertEvent(event, `conflict:${event.id}`, 'conflict', event.note ?? ruleNote),
        )
        if (inserted) reviews += 1
      }

      for (const candidate of events) {
        const parsed = backgroundEventSchema.safeParse(candidate)
        if (!parsed.success) continue
        const event = parsed.data

        if (await getAlertEvent(event.id)) continue

        if (event.kind !== 'target' && event.kind !== 'stop') {
          const fresh = now - event.at < QUEUED_EVENT_MAX_AGE_MS
          const rule = event.ruleId === null ? undefined : await getAlert(event.ruleId)
          if (!fresh || !rule || !ruleMatchesEvent(rule, event)) {
            await recordConflict(event, rule?.note ?? null)
            continue
          }
          const inserted = await importAlertEvent(
            toAlertEvent(event, event.id, event.kind, event.note ?? rule.note),
          )
          if (!inserted) continue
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
          continue
        }

        const level = event.level
        const trade = event.tradeId === null ? undefined : await getTrade(event.tradeId)
        if (trade?.isSample === true) continue
        const fresh = now - event.at < QUEUED_EVENT_MAX_AGE_MS

        if (!fresh || level === null || !isTradeHit(event, trade)) {
          await recordConflict(event, null)
          continue
        }

        const inserted = await importAlertEvent(
          toAlertEvent(event, event.id, event.kind, event.note ?? null),
        )
        if (!inserted) continue
        imported += 1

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
            reason: event.kind,
            at: event.at,
            price: event.price,
          }),
        })
        if (applied) closed += 1
      }

      await pruneAlertEvents(HISTORY_LIMIT)
      return { imported, closed, reviews }
    },
  )
}
