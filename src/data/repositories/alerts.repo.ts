import Dexie from 'dexie'
import { newId } from '@/lib/id'
import { db } from '../db'
import {
  alertDedupeRowSchema,
  pruneAlertDedupeRows,
  type AlertDedupeRow,
} from '../models/alertDedupe'
import {
  alertEventSchema,
  priceAlertSchema,
  type AlertEvent,
  type AlertEventDraft,
  type AlertResolution,
  type PriceAlert,
  type PriceAlertDraft,
} from '../models/price'
import { tradeSchema } from '../models/trade'

export type AlertStatePatch = Partial<
  Pick<PriceAlert, 'armed' | 'lastPrice' | 'lastFiredAt' | 'referencePrice' | 'enabled'>
>

export async function listAlerts(): Promise<PriceAlert[]> {
  return db.priceAlerts.orderBy('updatedAt').reverse().toArray()
}

export async function getAlert(id: string): Promise<PriceAlert | undefined> {
  return db.priceAlerts.get(id)
}

export async function createAlert(draft: PriceAlertDraft): Promise<PriceAlert> {
  const now = Date.now()
  const alert = priceAlertSchema.parse({
    ...draft,
    id: newId(),
    createdAt: now,
    updatedAt: now,
  })
  await db.priceAlerts.add(alert)
  return alert
}

export async function updateAlert(
  id: string,
  patch: Partial<PriceAlertDraft>,
): Promise<PriceAlert> {
  if (Object.values(patch).some((value) => value === undefined)) {
    throw new Error('alert patch contains undefined')
  }
  return db.transaction('rw', db.priceAlerts, async () => {
    const existing = await db.priceAlerts.get(id)
    if (!existing) {
      throw new Error('alert not found')
    }
    const parsed = priceAlertSchema.parse({
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: Date.now(),
    })
    await db.priceAlerts.put(parsed)
    return parsed
  })
}

export async function updateAlertState(
  id: string,
  runtimePatch: AlertStatePatch,
): Promise<PriceAlert> {
  if (Object.values(runtimePatch).some((value) => value === undefined)) {
    throw new Error('alert state patch contains undefined')
  }
  return db.transaction('rw', db.priceAlerts, async () => {
    const existing = await db.priceAlerts.get(id)
    if (!existing) {
      throw new Error('alert not found')
    }
    const patch: AlertStatePatch = {}
    if (runtimePatch.armed !== undefined) patch.armed = runtimePatch.armed
    if (runtimePatch.lastPrice !== undefined) patch.lastPrice = runtimePatch.lastPrice
    if (runtimePatch.lastFiredAt !== undefined) patch.lastFiredAt = runtimePatch.lastFiredAt
    if (runtimePatch.referencePrice !== undefined) {
      patch.referencePrice = runtimePatch.referencePrice
    }
    if (runtimePatch.enabled !== undefined) patch.enabled = runtimePatch.enabled
    const parsed = priceAlertSchema.parse({
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
    })
    await db.priceAlerts.put(parsed)
    return parsed
  })
}

export async function deleteAlert(id: string): Promise<void> {
  await db.priceAlerts.delete(id)
}

export async function listAlertEvents(limit = 500): Promise<AlertEvent[]> {
  const safeLimit = Math.max(0, Math.floor(limit))
  return db.alertEvents.orderBy('at').reverse().limit(safeLimit).toArray()
}

export async function getAlertEvent(id: string): Promise<AlertEvent | undefined> {
  return db.alertEvents.get(id)
}

export async function importAlertEvent(event: AlertEvent): Promise<boolean> {
  const existing = await db.alertEvents.get(event.id)
  if (existing) return false
  const parsed = alertEventSchema.parse(event)
  try {
    await db.alertEvents.add(parsed)
    return true
  } catch (error) {
    if (error instanceof Dexie.ConstraintError) return false
    throw error
  }
}

export async function createAlertEvent(draft: AlertEventDraft): Promise<AlertEvent> {
  const event = alertEventSchema.parse({
    ...draft,
    id: newId(),
    createdAt: Date.now(),
  })
  await db.alertEvents.add(event)
  return event
}

export async function markAlertEventRead(id: string): Promise<void> {
  await db.transaction('rw', db.alertEvents, async () => {
    const existing = await db.alertEvents.get(id)
    if (!existing) return
    const now = Date.now()
    await db.alertEvents.update(id, {
      status: existing.status === 'unread' ? 'read' : existing.status,
      readAt: existing.readAt ?? now,
    })
  })
}

export async function markAllAlertEventsRead(): Promise<void> {
  await db.alertEvents
    .where('status')
    .equals('unread')
    .modify({ status: 'read', readAt: Date.now() })
}

export async function resolveAlertEvent(id: string, resolution: AlertResolution): Promise<void> {
  await db.transaction('rw', db.alertEvents, async () => {
    const existing = await db.alertEvents.get(id)
    if (!existing) {
      throw new Error('alert event not found')
    }
    await db.alertEvents.update(id, {
      status: 'resolved',
      resolution,
      readAt: existing.readAt ?? Date.now(),
    })
  })
}

export async function closeTradeAtReviewLevel(
  event: AlertEvent,
  level: 'target' | 'stop',
): Promise<'closed' | 'changed'> {
  return db.transaction('rw', db.trades, db.alertEvents, async () => {
    const storedEvent = await db.alertEvents.get(event.id)
    if (!storedEvent) throw new Error('alert event not found')
    if (storedEvent.status === 'resolved' || storedEvent.status === 'dismissed') return 'changed'
    if (storedEvent.tradeId === null) return 'changed'
    const trade = await db.trades.get(storedEvent.tradeId)
    if (!trade) throw new Error('trade not found')
    const price = level === 'target' ? storedEvent.targetPrice : storedEvent.stopPrice
    if (price === null) return 'changed'
    if (
      trade.status !== 'open' ||
      trade.direction !== storedEvent.direction ||
      trade.targetPrice !== storedEvent.targetPrice ||
      trade.stopPrice !== storedEvent.stopPrice
    ) {
      return 'changed'
    }
    const now = Date.now()
    const updated = tradeSchema.parse({
      ...trade,
      status: 'closed',
      exitPrice: price,
      closedAt: storedEvent.at,
      updatedAt: now,
    })
    await db.trades.put(updated)
    await db.alertEvents.update(storedEvent.id, {
      status: 'resolved',
      resolution: level,
      readAt: storedEvent.readAt ?? now,
    })
    return 'closed'
  })
}

export async function dismissAlertEvent(id: string): Promise<void> {
  await db.transaction('rw', db.alertEvents, async () => {
    const existing = await db.alertEvents.get(id)
    if (!existing) {
      throw new Error('alert event not found')
    }
    await db.alertEvents.update(id, {
      status: 'dismissed',
      resolution: 'dismiss',
      readAt: existing.readAt ?? Date.now(),
    })
  })
}

export async function pruneAlertEvents(keep = 500): Promise<void> {
  const safeKeep = Math.max(0, Math.floor(keep))
  await db.transaction('rw', db.alertEvents, async () => {
    const count = await db.alertEvents.count()
    if (count <= safeKeep) return
    const keys = await db.alertEvents.orderBy('at').reverse().offset(safeKeep).primaryKeys()
    if (keys.length > 0) {
      await db.alertEvents.bulkDelete(keys)
    }
  })
}

export async function replaceAllAlerts(alerts: PriceAlert[]): Promise<void> {
  const parsed = alerts.map((alert) => priceAlertSchema.parse(alert))
  await db.transaction('rw', db.priceAlerts, async () => {
    await db.priceAlerts.clear()
    if (parsed.length > 0) {
      await db.priceAlerts.bulkAdd(parsed)
    }
  })
}

export async function mergeAlerts(alerts: PriceAlert[]): Promise<void> {
  if (alerts.length > 0) {
    await db.priceAlerts.bulkPut(alerts.map((alert) => priceAlertSchema.parse(alert)))
  }
}

export async function replaceAllAlertEvents(events: AlertEvent[]): Promise<void> {
  const parsed = events.map((event) => alertEventSchema.parse(event))
  await db.transaction('rw', db.alertEvents, async () => {
    await db.alertEvents.clear()
    if (parsed.length > 0) {
      await db.alertEvents.bulkAdd(parsed)
    }
  })
}

export async function mergeAlertEvents(events: AlertEvent[]): Promise<void> {
  if (events.length > 0) {
    await db.alertEvents.bulkPut(events.map((event) => alertEventSchema.parse(event)))
  }
}

export async function deleteAlertEvent(id: string): Promise<void> {
  await db.alertEvents.delete(id)
}

export async function clearAlertEvents(): Promise<void> {
  await db.alertEvents.clear()
}

export async function claimAlertDedupeRow(row: AlertDedupeRow): Promise<boolean> {
  const parsed = alertDedupeRowSchema.parse(row)
  return db.transaction('rw', db.alertDedupe, async () => {
    if (await db.alertDedupe.get(parsed.key)) return false
    await db.alertDedupe.add(parsed)
    return true
  })
}

export async function listAlertDedupe(): Promise<AlertDedupeRow[]> {
  return db.alertDedupe.toArray()
}

export async function pruneAlertDedupe(now: number, newestKeys?: readonly string[]): Promise<void> {
  const rows = await db.alertDedupe.toArray()
  const keptKeys = new Set(pruneAlertDedupeRows(rows, { now, newestKeys }).map((row) => row.key))
  const dropKeys = rows.filter((row) => !keptKeys.has(row.key)).map((row) => row.key)
  if (dropKeys.length > 0) await db.alertDedupe.bulkDelete(dropKeys)
}

export async function replaceAllAlertDedupe(rows: AlertDedupeRow[]): Promise<void> {
  const parsed = rows.map((row) => alertDedupeRowSchema.parse(row))
  await db.transaction('rw', db.alertDedupe, async () => {
    await db.alertDedupe.clear()
    if (parsed.length > 0) await db.alertDedupe.bulkAdd(parsed)
  })
}

export async function mergeAlertDedupe(rows: AlertDedupeRow[]): Promise<void> {
  if (rows.length === 0) return
  await db.alertDedupe.bulkPut(rows.map((row) => alertDedupeRowSchema.parse(row)))
}

export async function clearAlertDedupe(): Promise<void> {
  await db.alertDedupe.clear()
}
