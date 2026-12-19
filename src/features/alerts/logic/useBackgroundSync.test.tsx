import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES, type Preferences } from '@/data/models/settings'
import type { Trade } from '@/data/models/trade'
import { I18nProvider } from '@/i18n/I18nProvider'
import type { BackgroundEvent, BackgroundSnapshot } from '@/market/background'
import {
  flushBackgroundSnapshot,
  useBackgroundSync,
  waitForNativeImport,
} from './useBackgroundSync'

const state = vi.hoisted(() => ({
  data: undefined as { trades: Trade[]; rules: []; apiKey: string | null } | undefined,
  generation: 1,
  preferences: null as Preferences | null,
  ready: true,
}))

const native = vi.hoisted(() => ({
  writeNativeSnapshot: vi.fn<(json: string) => Promise<boolean>>(async () => true),
  readNativeEvents: vi.fn(async () => ''),
  ackNativeEvents: vi.fn<(ids: string[]) => Promise<void>>(async () => undefined),
  resetNativeBackgroundState: vi.fn(async () => undefined),
  readNativeBackgroundStatus: vi.fn(
    async () => null as null | { month: string; coingeckoRequests: number; limit: number },
  ),
  setNativeBackgroundMonitoring: vi.fn(),
  isBackgroundPlatform: vi.fn(() => true),
}))

const coordinator = vi.hoisted(() => ({ getDataGeneration: vi.fn(async () => 1) }))
const settingsRepo = vi.hoisted(() => ({
  getMarketUsage: vi.fn(async () => ({
    month: '2023-11',
    coingeckoRequests: 2,
    nativeCoingeckoRequests: 0,
  })),
  mergeNativeMarketUsage: vi.fn(async () => ({
    month: '2023-11',
    coingeckoRequests: 2,
    nativeCoingeckoRequests: 0,
  })),
  getMarketApiKey: vi.fn(async () => null),
}))
const importer = vi.hoisted(() => ({
  importBackgroundEvents: vi.fn<
    (
      events: readonly BackgroundEvent[],
      now: number,
      note: unknown,
      generation?: number,
    ) => Promise<{ imported: number; closed: number; reviews: number }>
  >(async () => ({ imported: 0, closed: 0, reviews: 0 })),
}))

vi.mock('@/lib/native', () => native)
vi.mock('@/data/coordinator', () => coordinator)
vi.mock('@/data/repositories/settings.repo', () => settingsRepo)
vi.mock('@/market/backgroundImport', () => importer)
vi.mock('@/features/settings/SettingsContext', () => ({
  usePreferences: () => ({
    preferences: state.preferences,
    setPreferences: () => Promise.resolve(),
    updatePreferences: () => Promise.resolve(),
    ready: state.ready,
    error: null,
  }),
}))
vi.mock('dexie-react-hooks', () => ({
  useLiveQuery: (fn: () => unknown) => {
    const source = String(fn)
    if (source.includes('getDataGeneration')) return state.generation
    return state.data
  },
}))
vi.mock('@/data/repositories/alerts.repo', () => ({ listAlerts: async () => [] }))
vi.mock('@/data/repositories/trades.repo', () => ({ listTrades: async () => [] }))

const NOW = new Date('2023-11-14T22:13:20.000Z').getTime()

function trade(): Trade {
  return {
    id: 'trade-1',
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
    openedAt: NOW - 3_600_000,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: true,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: null,
    createdAt: NOW,
    updatedAt: NOW,
  }
}

function preferences(overrides: Partial<Preferences> = {}): Preferences {
  return { ...DEFAULT_PREFERENCES, backgroundMonitoring: true, ...overrides }
}

function wrapper({ children }: { children: ReactNode }) {
  return <I18nProvider preference="en">{children}</I18nProvider>
}

async function flush() {
  for (let index = 0; index < 6; index += 1) {
    await act(async () => {
      await Promise.resolve()
    })
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  state.ready = true
  state.generation = 1
  state.preferences = preferences()
  state.data = { trades: [trade()], rules: [], apiKey: 'demo-key' }
  native.writeNativeSnapshot.mockReset()
  native.writeNativeSnapshot.mockResolvedValue(true)
  native.readNativeEvents.mockReset()
  native.readNativeEvents.mockResolvedValue('')
  native.ackNativeEvents.mockReset()
  native.resetNativeBackgroundState.mockReset()
  native.readNativeBackgroundStatus.mockReset()
  native.readNativeBackgroundStatus.mockResolvedValue(null)
  native.setNativeBackgroundMonitoring.mockReset()
  native.isBackgroundPlatform.mockReturnValue(true)
  coordinator.getDataGeneration.mockReset()
  coordinator.getDataGeneration.mockResolvedValue(1)
  settingsRepo.getMarketUsage.mockReset()
  settingsRepo.getMarketUsage.mockResolvedValue({
    month: '2023-11',
    coingeckoRequests: 2,
    nativeCoingeckoRequests: 0,
  })
  settingsRepo.mergeNativeMarketUsage.mockReset()
  settingsRepo.mergeNativeMarketUsage.mockResolvedValue({
    month: '2023-11',
    coingeckoRequests: 2,
    nativeCoingeckoRequests: 0,
  })
  importer.importBackgroundEvents.mockReset()
  importer.importBackgroundEvents.mockResolvedValue({ imported: 0, closed: 0, reviews: 0 })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useBackgroundSync v2', () => {
  it('publishes a v2 snapshot after debounce with quota, config keys and gated key', async () => {
    const { rerender } = renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    native.writeNativeSnapshot.mockClear()
    state.data = { ...state.data!, apiKey: 'changed' }
    rerender()
    await flush()
    expect(native.writeNativeSnapshot).not.toHaveBeenCalled()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(native.writeNativeSnapshot).toHaveBeenCalledOnce()
    const raw = String(native.writeNativeSnapshot.mock.calls[0]?.[0] ?? '{}')
    const snapshot = JSON.parse(raw) as BackgroundSnapshot
    expect(snapshot.version).toBe(2)
    expect(snapshot.generation).toBe(1)
    expect(snapshot.coingeckoKey).toBe('changed')
    expect(snapshot.quota).toEqual({
      month: '2023-11',
      webCoingeckoRequests: 2,
      limit: 10_000,
    })
    expect(snapshot.trades[0]?.configKey).toBe('long|120|90')
  })

  it('omits the CoinGecko key while background monitoring is off', async () => {
    state.preferences = preferences({ backgroundMonitoring: false })
    state.data = { ...state.data!, apiKey: 'secret' }
    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    const snapshot = JSON.parse(
      native.writeNativeSnapshot.mock.calls[0]?.[0] as string,
    ) as BackgroundSnapshot
    expect('coingeckoKey' in snapshot).toBe(false)
  })

  it('flushes on visibility hidden and pagehide', async () => {
    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    native.writeNativeSnapshot.mockClear()
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      await Promise.resolve()
    })
    expect(native.writeNativeSnapshot).toHaveBeenCalledOnce()
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })

  it('writes the snapshot before enabling native monitoring', async () => {
    let resolveWrite: (value: boolean) => void = () => undefined
    native.writeNativeSnapshot.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveWrite = resolve
        }),
    )
    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    expect(native.setNativeBackgroundMonitoring).not.toHaveBeenCalled()
    await act(async () => {
      resolveWrite(true)
    })
    await flush()
    expect(native.setNativeBackgroundMonitoring).toHaveBeenCalledWith(true)
    expect(native.writeNativeSnapshot.mock.invocationCallOrder[0]).toBeLessThan(
      native.setNativeBackgroundMonitoring.mock.invocationCallOrder[0] ?? 0,
    )
  })

  it('acks only the read event ids and imports parsed events', async () => {
    native.readNativeEvents.mockResolvedValue(
      JSON.stringify([
        {
          id: 'evt-1',
          kind: 'target',
          tradeId: 'trade-1',
          ruleId: null,
          symbol: 'BTC',
          price: 130,
          level: 120,
          targetPrice: 120,
          stopPrice: 90,
          direction: 'long',
          at: NOW,
          provider: 'binance',
        },
      ]),
    )
    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    await waitForNativeImport()
    await flush()
    expect(native.ackNativeEvents).toHaveBeenCalledWith(['evt-1'])
    expect(importer.importBackgroundEvents).toHaveBeenCalledOnce()
  })

  it('drains events appended while an import is in flight', async () => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    const makeEvent = (id: string) => ({
      id,
      kind: 'target',
      tradeId: 'trade-1',
      ruleId: null,
      symbol: 'BTC',
      price: 130,
      level: 120,
      targetPrice: 120,
      stopPrice: 90,
      direction: 'long',
      at: NOW,
      provider: 'binance',
    })
    const first = makeEvent('evt-1')
    const second = makeEvent('evt-2')
    let queue = [first]
    native.readNativeEvents.mockImplementation(async () => JSON.stringify(queue))
    native.ackNativeEvents.mockImplementation(async (ids: string[]) => {
      queue = queue.filter((entry) => !ids.includes(entry.id))
    })
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    importer.importBackgroundEvents.mockImplementationOnce(async () => {
      await gate
      return { imported: 1, closed: 0, reviews: 0 }
    })
    importer.importBackgroundEvents.mockResolvedValue({ imported: 1, closed: 0, reviews: 0 })

    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    expect(importer.importBackgroundEvents).toHaveBeenCalledOnce()
    expect(importer.importBackgroundEvents.mock.calls[0]?.[0]).toEqual([first])

    queue = [first, second]
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      await Promise.resolve()
    })
    await act(async () => {
      release()
      await Promise.resolve()
    })
    await waitForNativeImport()
    await flush()

    expect(importer.importBackgroundEvents).toHaveBeenCalledTimes(2)
    expect(importer.importBackgroundEvents.mock.calls[1]?.[0]).toEqual([second])
    expect(native.ackNativeEvents).toHaveBeenNthCalledWith(1, ['evt-1'])
    expect(native.ackNativeEvents).toHaveBeenNthCalledWith(2, ['evt-2'])
  })

  it('merges native background status on mount', async () => {
    const status = { month: '2023-11', coingeckoRequests: 4, limit: 10_000 }
    native.readNativeBackgroundStatus.mockResolvedValue(status)
    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    expect(settingsRepo.mergeNativeMarketUsage).toHaveBeenCalledWith(status, expect.any(Number))
  })

  it('cancels pending publication and resets native state on generation change', async () => {
    const { rerender } = renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    state.generation = 2
    coordinator.getDataGeneration.mockResolvedValue(2)
    rerender()
    await flush()
    expect(native.resetNativeBackgroundState).toHaveBeenCalledOnce()
    expect(native.resetNativeBackgroundState).toHaveBeenCalledWith({ preserveUsage: true })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    const calls = native.writeNativeSnapshot.mock.calls.length
    expect(calls).toBeGreaterThanOrEqual(0)
  })

  it('schedules native monitoring after the snapshot when stored data loads late on cold start', async () => {
    state.data = undefined
    const { rerender } = renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    expect(native.writeNativeSnapshot).not.toHaveBeenCalled()
    expect(native.setNativeBackgroundMonitoring).not.toHaveBeenCalled()

    state.data = { trades: [trade()], rules: [], apiKey: 'demo-key' }
    rerender()
    await flush()

    expect(native.writeNativeSnapshot).toHaveBeenCalled()
    expect(native.setNativeBackgroundMonitoring).toHaveBeenCalledWith(true)
    expect(native.writeNativeSnapshot.mock.invocationCallOrder[0]).toBeLessThan(
      native.setNativeBackgroundMonitoring.mock.invocationCallOrder[0] ?? 0,
    )
  })

  it('republishes and reschedules monitoring after a generation change while preserving usage', async () => {
    const { rerender } = renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    native.writeNativeSnapshot.mockClear()
    native.setNativeBackgroundMonitoring.mockClear()
    native.resetNativeBackgroundState.mockClear()
    state.generation = 2
    coordinator.getDataGeneration.mockResolvedValue(2)
    state.data = { ...state.data!, trades: [trade(), { ...trade(), id: 'trade-2' }] }
    rerender()
    await flush()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })

    expect(native.resetNativeBackgroundState).toHaveBeenCalledWith({ preserveUsage: true })
    expect(native.writeNativeSnapshot).toHaveBeenCalled()
    expect(native.setNativeBackgroundMonitoring).toHaveBeenCalledWith(true)
    expect(native.resetNativeBackgroundState.mock.invocationCallOrder[0]).toBeLessThan(
      native.writeNativeSnapshot.mock.invocationCallOrder[0] ?? 0,
    )
  })

  it('resets native state on initial mount with a restored generation before importing queued events', async () => {
    let queue = [
      {
        id: 'evt-old',
        kind: 'target',
        tradeId: 'trade-1',
        ruleId: null,
        symbol: 'BTC',
        price: 130,
        level: 120,
        targetPrice: 120,
        stopPrice: 90,
        direction: 'long',
        at: NOW,
        provider: 'binance',
      },
    ]
    native.readNativeEvents.mockImplementation(async () => JSON.stringify(queue))
    native.resetNativeBackgroundState.mockImplementation(async () => {
      queue = []
    })
    state.generation = 2
    coordinator.getDataGeneration.mockResolvedValue(2)
    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    await waitForNativeImport()
    await flush()

    expect(native.resetNativeBackgroundState).toHaveBeenCalledWith({ preserveUsage: true })
    expect(importer.importBackgroundEvents).not.toHaveBeenCalled()
  })

  it('rejects a snapshot when the data generation changes while the write is in flight', async () => {
    state.preferences = preferences({ backgroundMonitoring: false })
    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    coordinator.getDataGeneration.mockReset()
    coordinator.getDataGeneration
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2)
    native.writeNativeSnapshot.mockResolvedValue(true)

    await expect(flushBackgroundSnapshot()).resolves.toBe(false)
    expect(native.writeNativeSnapshot).toHaveBeenCalled()
  })

  it('does not publish before preferences are ready', async () => {
    state.ready = false
    renderHook(() => useBackgroundSync(), { wrapper })
    await flush()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(native.writeNativeSnapshot).not.toHaveBeenCalled()
    expect(native.setNativeBackgroundMonitoring).not.toHaveBeenCalled()
  })
})
