import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  applyAutoClose,
  clearTrades,
  createTrade,
  getTrade,
  updateTrade,
  updateTradeFromForm,
} from './trades.repo'
import { tradeSchema, type Trade, type TradeDraft } from '../models/trade'

function makeDraft(overrides: Partial<TradeDraft> = {}): TradeDraft {
  return {
    symbol: 'BTCUSDT',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 50000,
    exitPrice: null,
    size: 0.1,
    leverage: 10,
    stopPrice: null,
    targetPrice: null,
    fees: 5,
    openedAt: 1,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    ...overrides,
  }
}

function draftFromTrade(trade: Trade, overrides: Partial<TradeDraft> = {}): TradeDraft {
  return {
    symbol: trade.symbol,
    market: trade.market,
    direction: trade.direction,
    status: trade.status,
    entryPrice: trade.entryPrice,
    exitPrice: trade.exitPrice,
    size: trade.size,
    leverage: trade.leverage,
    stopPrice: trade.stopPrice,
    targetPrice: trade.targetPrice,
    fees: trade.fees,
    openedAt: trade.openedAt,
    closedAt: trade.closedAt,
    strategy: trade.strategy,
    notes: trade.notes,
    tags: trade.tags,
    autoClose: trade.autoClose,
    binanceSymbol: trade.binanceSymbol,
    coingeckoId: trade.coingeckoId,
    mappingOptOut: trade.mappingOptOut,
    ...overrides,
  }
}

describe('updateTrade', () => {
  beforeEach(async () => {
    await clearTrades()
  })

  afterEach(async () => {
    await clearTrades()
  })

  it('rejects an undefined market without persisting it', async () => {
    const trade = await createTrade(makeDraft())

    await expect(
      updateTrade(trade.id, { market: undefined } as unknown as Partial<TradeDraft>),
    ).rejects.toThrow()

    const stored = await getTrade(trade.id)
    expect(stored?.market).toBe('crypto')
  })

  it('persists a valid partial patch', async () => {
    const trade = await createTrade(makeDraft())

    await updateTrade(trade.id, { entryPrice: 51000, tags: ['breakout'] })

    const stored = await getTrade(trade.id)
    expect(stored?.entryPrice).toBe(51000)
    expect(stored?.tags).toEqual(['breakout'])
    expect(stored?.symbol).toBe('BTCUSDT')
  })

  it('rejects an invalid patch and leaves the stored row unchanged', async () => {
    const trade = await createTrade(makeDraft())

    await expect(updateTrade(trade.id, { entryPrice: 0 })).rejects.toThrow()

    const stored = await getTrade(trade.id)
    expect(stored?.entryPrice).toBe(50000)
  })
})

it('parses legacy records without mappingOptOut', () => {
  const parsed = tradeSchema.parse({
    ...makeDraft(),
    id: 'legacy',
    createdAt: 1,
    updatedAt: 1,
  })
  expect(parsed.mappingOptOut).toBeUndefined()
})

describe('updateTradeFromForm', () => {
  beforeEach(async () => {
    await clearTrades()
  })

  afterEach(async () => {
    await clearTrades()
  })

  it('preserves an auto-close while saving other edits', async () => {
    const original = await createTrade(
      makeDraft({
        entryPrice: 100,
        notes: 'thesis',
        tags: ['breakout'],
        stopPrice: 90,
        targetPrice: 120,
      }),
    )
    await applyAutoClose(original.id, {
      level: 120,
      at: 2000,
      direction: 'long',
      targetPrice: 120,
      stopPrice: 90,
      note: 'hit target',
    })

    const saved = await updateTradeFromForm(
      original.id,
      draftFromTrade(original, { entryPrice: 105 }),
      original,
    )

    expect(saved).toMatchObject({
      status: 'closed',
      exitPrice: 120,
      closedAt: 2000,
      entryPrice: 105,
      autoClose: false,
      tags: ['breakout', 'auto-closed'],
      notes: 'thesis\nhit target',
    })
  })

  it('keeps edited notes and appends the stored auto-close note', async () => {
    const original = await createTrade(
      makeDraft({
        entryPrice: 100,
        notes: 'thesis',
        tags: ['breakout'],
        stopPrice: 90,
        targetPrice: 120,
      }),
    )
    await applyAutoClose(original.id, {
      level: 120,
      at: 2000,
      direction: 'long',
      targetPrice: 120,
      stopPrice: 90,
      note: 'hit target',
    })

    const saved = await updateTradeFromForm(
      original.id,
      draftFromTrade(original, { notes: 'new thesis', tags: ['swing'] }),
      original,
    )

    expect(saved).toMatchObject({
      tags: ['swing', 'auto-closed'],
      notes: 'new thesis\nhit target',
    })
  })

  it('keeps edited notes and appends stored notes when original notes were null', async () => {
    const original = await createTrade(
      makeDraft({ entryPrice: 100, stopPrice: 90, targetPrice: 120 }),
    )
    await applyAutoClose(original.id, {
      level: 120,
      at: 2000,
      direction: 'long',
      targetPrice: 120,
      stopPrice: 90,
      note: 'hit target',
    })

    const saved = await updateTradeFromForm(
      original.id,
      draftFromTrade(original, { notes: 'new thesis' }),
      original,
    )

    expect(saved).toMatchObject({
      status: 'closed',
      notes: 'new thesis\nhit target',
    })
  })

  it('keeps stored auto-close notes when original notes were null and draft notes are unchanged', async () => {
    const original = await createTrade(
      makeDraft({ entryPrice: 100, stopPrice: 90, targetPrice: 120 }),
    )
    await applyAutoClose(original.id, {
      level: 120,
      at: 2000,
      direction: 'long',
      targetPrice: 120,
      stopPrice: 90,
      note: 'hit target',
    })

    const saved = await updateTradeFromForm(
      original.id,
      draftFromTrade(original, { entryPrice: 105 }),
      original,
    )

    expect(saved).toMatchObject({
      entryPrice: 105,
      notes: 'hit target',
    })
  })

  it('rejects a manual close when the stored trade auto-closed differently', async () => {
    const original = await createTrade(
      makeDraft({ entryPrice: 100, stopPrice: 90, targetPrice: 120 }),
    )
    await applyAutoClose(original.id, {
      level: 120,
      at: 2000,
      direction: 'long',
      targetPrice: 120,
      stopPrice: 90,
      note: 'hit target',
    })

    await expect(
      updateTradeFromForm(
        original.id,
        draftFromTrade(original, { status: 'closed', exitPrice: 130, closedAt: 3000 }),
        original,
      ),
    ).rejects.toThrow('trade changed during edit')

    expect(await getTrade(original.id)).toMatchObject({
      status: 'closed',
      exitPrice: 120,
      closedAt: 2000,
      tags: ['auto-closed'],
      notes: 'hit target',
    })
  })

  it('keeps a mapping written while the form was open when mapping did not change', async () => {
    const original = await createTrade(makeDraft())
    await updateTrade(original.id, { binanceSymbol: 'BTCUSDT', coingeckoId: null })

    const saved = await updateTradeFromForm(
      original.id,
      draftFromTrade(original, { notes: 'edited' }),
      original,
    )

    expect(saved).toMatchObject({
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
      notes: 'edited',
    })
  })

  it('rejects a mapping edit that conflicts with a stored mapping change', async () => {
    const original = await createTrade(makeDraft())
    await updateTrade(original.id, { binanceSymbol: 'BTCUSDT', coingeckoId: null })

    await expect(
      updateTradeFromForm(
        original.id,
        draftFromTrade(original, { binanceSymbol: 'ETHUSDT', coingeckoId: null }),
        original,
      ),
    ).rejects.toThrow('trade changed during edit')

    expect(await getTrade(original.id)).toMatchObject({
      binanceSymbol: 'BTCUSDT',
      coingeckoId: null,
    })
  })

  it('applies a mapping edit when the stored mapping still matches the original', async () => {
    const original = await createTrade(makeDraft())

    const saved = await updateTradeFromForm(
      original.id,
      draftFromTrade(original, { binanceSymbol: 'BTCUSDT', coingeckoId: null }),
      original,
    )

    expect(saved).toMatchObject({ binanceSymbol: 'BTCUSDT', coingeckoId: null })
  })
})

describe('applyAutoClose', () => {
  beforeEach(async () => {
    await clearTrades()
  })

  afterEach(async () => {
    await clearTrades()
  })

  it('closes an open trade at the exact level and appends the tag and note', async () => {
    const trade = await createTrade(makeDraft({ notes: 'original', tags: ['breakout'] }))

    const applied = await applyAutoClose(trade.id, {
      level: 62000,
      at: 1234,
      direction: trade.direction,
      targetPrice: trade.targetPrice,
      stopPrice: trade.stopPrice,
      note: 'hit target',
    })

    expect(applied).toBe(true)
    expect(await getTrade(trade.id)).toMatchObject({
      status: 'closed',
      exitPrice: 62000,
      closedAt: 1234,
      tags: ['breakout', 'auto-closed'],
      notes: 'original\nhit target',
    })
  })

  it('does not duplicate the auto-closed tag or replace existing notes', async () => {
    const trade = await createTrade(makeDraft({ notes: 'original', tags: ['auto-closed'] }))

    await applyAutoClose(trade.id, {
      level: 62000,
      at: 1234,
      direction: trade.direction,
      targetPrice: trade.targetPrice,
      stopPrice: trade.stopPrice,
      note: 'hit target',
    })

    expect(await getTrade(trade.id)).toMatchObject({
      tags: ['auto-closed'],
      notes: 'original\nhit target',
    })
  })

  it('leaves a missing or already closed trade untouched', async () => {
    expect(
      await applyAutoClose('missing', {
        level: 62000,
        at: 1234,
        direction: 'long',
        targetPrice: null,
        stopPrice: null,
        note: 'hit target',
      }),
    ).toBe(false)

    const trade = await createTrade(makeDraft())
    await updateTrade(trade.id, { status: 'closed', exitPrice: 1, closedAt: 1 })

    expect(
      await applyAutoClose(trade.id, {
        level: 62000,
        at: 1234,
        direction: trade.direction,
        targetPrice: trade.targetPrice,
        stopPrice: trade.stopPrice,
        note: 'hit target',
      }),
    ).toBe(false)
    expect(await getTrade(trade.id)).toMatchObject({
      status: 'closed',
      exitPrice: 1,
      closedAt: 1,
      tags: [],
      notes: null,
    })
  })
})
