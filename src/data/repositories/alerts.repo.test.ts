import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../db'
import type { AlertEventDraft, PriceAlertDraft } from '../models/price'
import type { TradeDraft } from '../models/trade'
import {
  clearAlertEvents,
  closeTradeAtReviewLevel,
  createAlert,
  createAlertEvent,
  deleteAlert,
  deleteAlertEvent,
  dismissAlertEvent,
  getAlert,
  getAlertEvent,
  listAlertEvents,
  listAlerts,
  markAlertEventRead,
  markAllAlertEventsRead,
  pruneAlertEvents,
  resolveAlertEvent,
  updateAlert,
} from './alerts.repo'
import { createTrade, getTrade, replaceAllTrades } from './trades.repo'

function alertDraft(overrides: Partial<PriceAlertDraft> = {}): PriceAlertDraft {
  return {
    kind: 'price',
    symbol: 'BTC',
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    priceMode: 'above',
    level: 70000,
    rangeLow: null,
    rangeHigh: null,
    percent: null,
    percentDirection: null,
    repeat: 'once',
    cooldownMinutes: 60,
    referencePrice: null,
    lastPrice: 68000,
    armed: true,
    enabled: true,
    note: null,
    lastFiredAt: null,
    ...overrides,
  }
}

function eventDraft(at: number, overrides: Partial<AlertEventDraft> = {}): AlertEventDraft {
  return {
    kind: 'level',
    tradeId: null,
    ruleId: null,
    symbol: 'BTC',
    price: 70000,
    level: 70000,
    targetPrice: null,
    stopPrice: null,
    at,
    provider: 'binance',
    status: 'unread',
    resolution: null,
    readAt: null,
    ...overrides,
  }
}

function tradeDraft(overrides: Partial<TradeDraft> = {}): TradeDraft {
  return {
    symbol: 'BTC',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 100,
    exitPrice: null,
    size: 1,
    leverage: 1,
    stopPrice: 90,
    targetPrice: 120,
    fees: 0,
    openedAt: 1_700_000_000_000,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: false,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: null,
    ...overrides,
  }
}

describe('alert repository', () => {
  beforeEach(async () => {
    await clearAlertEvents()
    for (const alert of await listAlerts()) {
      await deleteAlert(alert.id)
    }
  })

  afterEach(async () => {
    await clearAlertEvents()
    for (const alert of await listAlerts()) {
      await deleteAlert(alert.id)
    }
  })

  it('creates, reads, updates and deletes a rule', async () => {
    const created = await createAlert(alertDraft())

    expect(created.id).toBeTruthy()
    expect(created.createdAt).toBeGreaterThan(0)
    expect(await getAlert(created.id)).toMatchObject({ symbol: 'BTC', level: 70000 })
    expect((await listAlerts()).map((alert) => alert.id)).toContain(created.id)

    await updateAlert(created.id, { level: 71000, note: 'updated' })

    const updated = await getAlert(created.id)
    expect(updated?.level).toBe(71000)
    expect(updated?.note).toBe('updated')
    expect(updated?.updatedAt).toBeGreaterThanOrEqual(created.updatedAt)

    await deleteAlert(created.id)
    expect(await getAlert(created.id)).toBeUndefined()
  })

  it('rejects an undefined patch without persisting it', async () => {
    const created = await createAlert(alertDraft())

    await expect(
      updateAlert(created.id, { level: undefined } as unknown as Partial<PriceAlertDraft>),
    ).rejects.toThrow()

    expect((await getAlert(created.id))?.level).toBe(70000)
  })

  it('lists events newest first and respects the limit', async () => {
    await createAlertEvent(eventDraft(1))
    await createAlertEvent(eventDraft(2))
    await createAlertEvent(eventDraft(3))

    expect((await listAlertEvents(2)).map((event) => event.at)).toEqual([3, 2])
    expect((await listAlertEvents()).map((event) => event.at)).toEqual([3, 2, 1])
  })

  it('deletes one event and keeps the rest', async () => {
    const first = await createAlertEvent(eventDraft(1))
    await createAlertEvent(eventDraft(2))

    await deleteAlertEvent(first.id)

    expect((await listAlertEvents()).map((event) => event.at)).toEqual([2])
  })

  it('ignores deleting an unknown event', async () => {
    await expect(deleteAlertEvent('missing')).resolves.toBeUndefined()
    expect(await listAlertEvents()).toEqual([])
  })

  it('clears every event', async () => {
    await createAlertEvent(eventDraft(1))
    await createAlertEvent(eventDraft(2))

    await clearAlertEvents()

    expect(await listAlertEvents()).toEqual([])
  })

  it('marks one event and all events read', async () => {
    const first = await createAlertEvent(eventDraft(1))
    const second = await createAlertEvent(eventDraft(2))

    await markAlertEventRead(first.id)
    const read = (await listAlertEvents()).find((event) => event.id === first.id)
    expect(read?.status).toBe('read')
    expect(read?.readAt).not.toBeNull()

    await markAllAlertEventsRead()
    expect((await listAlertEvents()).every((event) => event.status !== 'unread')).toBe(true)
    expect((await listAlertEvents()).find((event) => event.id === second.id)?.readAt).not.toBeNull()
  })

  it('serializes marking an event read with a concurrent resolution', async () => {
    const event = await createAlertEvent(eventDraft(1))
    const originalGet = db.alertEvents.get.bind(db.alertEvents)
    let releaseGet: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      releaseGet = resolve
    })
    let first = true
    const getSpy = vi.spyOn(db.alertEvents, 'get').mockImplementation((async (key: string) => {
      const row = await originalGet(key)
      if (first) {
        first = false
        await gate
      }
      return row
    }) as never)
    try {
      const mark = markAlertEventRead(event.id)
      const resolve = resolveAlertEvent(event.id, 'target')
      await Promise.resolve()
      await Promise.resolve()
      releaseGet()
      await Promise.all([mark, resolve])
    } finally {
      releaseGet()
      getSpy.mockRestore()
    }
    const stored = await getAlertEvent(event.id)
    expect(stored?.status).toBe('resolved')
    expect(stored?.resolution).toBe('target')
  })

  it('resolves an event with its resolution and keeps it read', async () => {
    const event = await createAlertEvent(eventDraft(1))

    await resolveAlertEvent(event.id, 'target')

    const resolved = (await listAlertEvents()).find((row) => row.id === event.id)
    expect(resolved?.status).toBe('resolved')
    expect(resolved?.resolution).toBe('target')
    expect(resolved?.readAt).not.toBeNull()
  })

  it('resolves an event with the refresh resolution', async () => {
    const event = await createAlertEvent(eventDraft(1))

    await resolveAlertEvent(event.id, 'refresh')

    const resolved = (await listAlertEvents()).find((row) => row.id === event.id)
    expect(resolved?.status).toBe('resolved')
    expect(resolved?.resolution).toBe('refresh')
  })

  it('dismisses an event with the dismissed status and resolution', async () => {
    const event = await createAlertEvent(eventDraft(1))

    await dismissAlertEvent(event.id)

    const dismissed = (await listAlertEvents()).find((row) => row.id === event.id)
    expect(dismissed?.status).toBe('dismissed')
    expect(dismissed?.resolution).toBe('dismiss')
    expect(dismissed?.readAt).not.toBeNull()
  })

  it('keeps an existing read time when dismissing', async () => {
    const event = await createAlertEvent(eventDraft(1, { status: 'read', readAt: 42 }))

    await dismissAlertEvent(event.id)

    const dismissed = (await listAlertEvents()).find((row) => row.id === event.id)
    expect(dismissed?.status).toBe('dismissed')
    expect(dismissed?.readAt).toBe(42)
  })

  it('prunes history to the newest 500 events', async () => {
    for (let at = 1; at <= 505; at += 1) {
      await createAlertEvent(eventDraft(at))
    }

    await pruneAlertEvents(500)

    const events = await listAlertEvents(500)
    expect(events).toHaveLength(500)
    expect(events[0]?.at).toBe(505)
    expect(events.at(-1)?.at).toBe(6)
  })
})

describe('closeTradeAtReviewLevel', () => {
  beforeEach(async () => {
    await clearAlertEvents()
    await replaceAllTrades([])
  })

  afterEach(async () => {
    await clearAlertEvents()
    await replaceAllTrades([])
  })

  async function seedReview(at = 1_700_000_500_000) {
    const trade = await createTrade(tradeDraft())
    const event = await createAlertEvent(
      eventDraft(at, {
        kind: 'gap',
        tradeId: trade.id,
        direction: 'long',
        level: null,
        targetPrice: 120,
        stopPrice: 90,
        at,
      }),
    )
    return { trade, event }
  }

  it('closes the trade and resolves the event in one transaction', async () => {
    const { trade, event } = await seedReview()

    expect(await closeTradeAtReviewLevel(event, 'target')).toBe('closed')

    const updated = await getTrade(trade.id)
    expect(updated).toMatchObject({ status: 'closed', exitPrice: 120, closedAt: event.at })
    expect(updated?.tags).not.toContain('auto-closed')
    expect(updated?.updatedAt).toBeGreaterThanOrEqual(trade.updatedAt)
    const stored = await getAlertEvent(event.id)
    expect(stored).toMatchObject({ status: 'resolved', resolution: 'target' })
    expect(stored?.readAt).not.toBeNull()
  })

  it('closes at the stop level and keeps an existing read time', async () => {
    const trade = await createTrade(tradeDraft())
    const event = await createAlertEvent(
      eventDraft(1_700_000_500_000, {
        kind: 'gap',
        tradeId: trade.id,
        direction: 'long',
        level: null,
        targetPrice: 120,
        stopPrice: 90,
        status: 'read',
        readAt: 42,
      }),
    )

    expect(await closeTradeAtReviewLevel(event, 'stop')).toBe('closed')

    expect(await getTrade(trade.id)).toMatchObject({
      status: 'closed',
      exitPrice: 90,
      closedAt: event.at,
    })
    expect(await getAlertEvent(event.id)).toMatchObject({
      status: 'resolved',
      resolution: 'stop',
      readAt: 42,
    })
  })

  it('returns changed without touching either row when the trade no longer matches', async () => {
    const { trade, event } = await seedReview()
    await db.trades.put({ ...trade, targetPrice: 121 })

    expect(await closeTradeAtReviewLevel(event, 'target')).toBe('changed')

    expect(await getTrade(trade.id)).toMatchObject({ status: 'open', targetPrice: 121 })
    expect(await getAlertEvent(event.id)).toMatchObject({
      status: 'unread',
      resolution: null,
    })

    const closed = await createTrade(
      tradeDraft({
        status: 'closed',
        exitPrice: 120,
        closedAt: 1_700_000_600_000,
      }),
    )
    const closedEvent = await createAlertEvent(
      eventDraft(1_700_000_500_000, {
        kind: 'gap',
        tradeId: closed.id,
        direction: 'long',
        level: null,
        targetPrice: 120,
        stopPrice: 90,
      }),
    )
    expect(await closeTradeAtReviewLevel(closedEvent, 'target')).toBe('changed')
    expect(await getAlertEvent(closedEvent.id)).toMatchObject({ status: 'unread' })
  })

  it('returns changed when the event is already resolved or dismissed', async () => {
    for (const status of ['resolved', 'dismissed'] as const) {
      const { trade, event } = await seedReview()

      await db.alertEvents.update(event.id, {
        status,
        resolution: status === 'resolved' ? 'target' : 'dismiss',
        readAt: 42,
      })

      expect(await closeTradeAtReviewLevel(event, 'target')).toBe('changed')
      expect(await getTrade(trade.id)).toMatchObject({ status: 'open' })
      expect(await getAlertEvent(event.id)).toMatchObject({ status, readAt: 42 })
    }
  })

  it('returns changed when the chosen event level is missing', async () => {
    const trade = await createTrade(tradeDraft())
    const event = await createAlertEvent(
      eventDraft(1_700_000_500_000, {
        kind: 'gap',
        tradeId: trade.id,
        direction: 'long',
        level: null,
        targetPrice: null,
        stopPrice: 90,
      }),
    )

    expect(await closeTradeAtReviewLevel(event, 'target')).toBe('changed')
    expect(await getTrade(trade.id)).toMatchObject({ status: 'open' })
    expect(await getAlertEvent(event.id)).toMatchObject({ status: 'unread' })
  })

  it('throws when the event or its trade is missing', async () => {
    const { trade, event } = await seedReview()

    await expect(
      closeTradeAtReviewLevel({ ...event, id: 'missing-event' }, 'target'),
    ).rejects.toThrow()

    const orphan = await createAlertEvent(
      eventDraft(1_700_000_500_000, {
        kind: 'gap',
        tradeId: 'missing-trade',
        direction: 'long',
        level: null,
        targetPrice: 120,
        stopPrice: 90,
      }),
    )
    await expect(closeTradeAtReviewLevel(orphan, 'target')).rejects.toThrow()
    expect(await getTrade(trade.id)).toMatchObject({ status: 'open' })
  })

  it('rolls back the trade close when resolving the event fails', async () => {
    const { trade, event } = await seedReview()
    const spy = vi
      .spyOn(db.alertEvents, 'update')
      .mockRejectedValueOnce(new Error('event write failed'))
    try {
      await expect(closeTradeAtReviewLevel(event, 'target')).rejects.toThrow()
    } finally {
      spy.mockRestore()
    }
    expect(await getTrade(trade.id)).toMatchObject({ status: 'open' })
    expect(await getAlertEvent(event.id)).toMatchObject({ status: 'unread' })
  })
})
