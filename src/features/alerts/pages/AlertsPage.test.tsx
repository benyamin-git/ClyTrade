import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  AlertEvent,
  AlertEventDraft,
  PriceAlert,
  PriceAlertDraft,
  PriceCacheEntry,
} from '@/data/models/price'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import { db } from '@/data/db'
import type { Trade, TradeDraft } from '@/data/models/trade'
import {
  claimAlertDedupeRow,
  createAlert,
  createAlertEvent,
  getAlertEvent,
  listAlertDedupe,
  listAlertEvents,
  replaceAllAlertEvents,
  replaceAllAlerts,
} from '@/data/repositories/alerts.repo'
import {
  createTrade,
  getTrade,
  replaceAllTrades,
  updateTrade,
  AUTO_CLOSED_TAG,
} from '@/data/repositories/trades.repo'
import { clearPriceCache, putPriceCache } from '@/data/repositories/prices.repo'
import { getPreferences, setPreferences } from '@/data/repositories/settings.repo'
import { useUnreadAlertCount } from '@/features/alerts/logic/useUnreadAlertCount'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { chooseOption } from '@/test/chooseOption'
import { I18nProvider } from '@/i18n/I18nProvider'
import { formatDate, formatDateTime } from '@/lib/dates'
import type { SchedulerStatus } from '@/market/scheduler'
import { reportSymbolMappingFailure, useSymbolMappingRetryTick } from '@/market/symbolMappingStatus'
import { STALE_MS, type MarketRef } from '@/market/types'
import { AlertStatusStrip } from '../components/AlertStatusStrip'
import { AlertsPage } from './AlertsPage'

const NOW = 1_700_000_000_000

const priceState = vi.hoisted(() => ({
  refs: [] as MarketRef[],
  reasons: [] as string[],
  status: {
    provider: 'auto',
    activeProvider: null,
    lastSuccessAt: null,
    nextAllowedAt: null,
    monthlyUsage: null,
    error: null,
    priceSource: null,
    unmappedCount: 0,
  } as SchedulerStatus,
  refresh: vi.fn(async (): Promise<void> => undefined),
}))

vi.mock('@/features/alerts/logic/useBackgroundSync', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/alerts/logic/useBackgroundSync')>()
  return { ...actual, flushBackgroundSnapshot: vi.fn(async () => true) }
})

vi.mock('@/market/usePrices', () => ({
  usePrices: (refs: readonly MarketRef[], reason: string) => {
    priceState.refs = [...refs]
    priceState.reasons.push(reason)
    return { prices: new Map(), status: priceState.status, refresh: priceState.refresh }
  },
}))

vi.mock('@/market/symbols', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/market/symbols')>()
  return { ...actual, resolveSymbol: async () => [] }
})

const platform = vi.hoisted(() => ({ current: 'web' as string }))

vi.mock('@/lib/version', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/version')>()
  return {
    ...actual,
    get APP_PLATFORM() {
      return platform.current
    },
  }
})

const native = vi.hoisted(() => ({
  setNativeBackgroundMonitoring: vi.fn<(enabled: boolean) => void>(),
  openNotificationSettings: vi.fn<() => void>(),
  readNativeBackgroundStatus: vi.fn(async () => null),
  readWindowsNotificationPermission: vi.fn<() => Promise<'granted' | 'denied'>>(
    async () => 'granted',
  ),
}))

vi.mock('@/lib/native', () => ({
  isAndroid: () => platform.current === 'android' || platform.current === 'androideabi',
  isBackgroundPlatform: () =>
    platform.current === 'windows' ||
    platform.current === 'android' ||
    platform.current === 'androideabi',
  setNativeBackgroundMonitoring: native.setNativeBackgroundMonitoring,
  openNotificationSettings: native.openNotificationSettings,
  readNativeBackgroundStatus: native.readNativeBackgroundStatus,
  readWindowsNotificationPermission: native.readWindowsNotificationPermission,
}))

const notificationPlugin = vi.hoisted(() => ({
  isPermissionGranted: vi.fn(async () => true),
  requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
}))

vi.mock('@tauri-apps/plugin-notification', () => notificationPlugin)

function alertDraft(overrides: Partial<PriceAlertDraft> = {}): PriceAlertDraft {
  return {
    kind: 'price',
    symbol: 'BTC',
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    priceMode: 'above',
    level: 68000,
    rangeLow: null,
    rangeHigh: null,
    percent: null,
    percentDirection: null,
    repeat: 'once',
    cooldownMinutes: 60,
    referencePrice: null,
    lastPrice: null,
    armed: true,
    enabled: true,
    note: null,
    lastFiredAt: null,
    ...overrides,
  }
}

async function seedAlert(overrides: Partial<PriceAlertDraft> = {}): Promise<PriceAlert> {
  return createAlert(alertDraft(overrides))
}

function tradeDraft(overrides: Partial<TradeDraft> = {}): TradeDraft {
  return {
    symbol: 'BTC',
    market: 'crypto',
    direction: 'long',
    status: 'open',
    entryPrice: 65000,
    exitPrice: null,
    size: 1,
    leverage: 1,
    stopPrice: 60000,
    targetPrice: 70000,
    fees: 0,
    openedAt: NOW - 3_600_000,
    closedAt: null,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: true,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: null,
    ...overrides,
  }
}

async function seedTrade(overrides: Partial<TradeDraft> = {}): Promise<Trade> {
  return createTrade(tradeDraft(overrides))
}

const defaultRuleLabels = {
  edit: 'Edit BTC Above alert, 68,000',
  delete: 'Delete BTC Above alert, 68,000',
  pause: 'Pause BTC Above alert, 68,000',
}

function tradeAlertDeleteLabel(symbol: string, direction: string, openedAt: number): string {
  return `Delete ${symbol} ${direction} trade alert, opened ${formatDate(openedAt)}`
}

function eventDraft(overrides: Partial<AlertEventDraft> = {}): AlertEventDraft {
  return {
    kind: 'target',
    tradeId: null,
    ruleId: null,
    symbol: 'BTC',
    price: 68000,
    level: 68000,
    targetPrice: null,
    stopPrice: null,
    at: NOW,
    provider: 'binance',
    status: 'unread',
    resolution: null,
    readAt: null,
    ...overrides,
  }
}

async function seedEvent(overrides: Partial<AlertEventDraft> = {}): Promise<AlertEvent> {
  return createAlertEvent(eventDraft(overrides))
}

function cachedPrice(overrides: Partial<PriceCacheEntry> = {}): PriceCacheEntry {
  return {
    key: 'binance:BTCUSDT',
    symbol: 'BTC',
    provider: 'binance',
    price: 65_000,
    fetchedAt: Date.now(),
    sourceTimestamp: null,
    ...overrides,
  }
}

function UnreadProbe() {
  const count = useUnreadAlertCount()
  return <span data-testid="unread-count">{count}</span>
}

function MappingRetryProbe() {
  const tick = useSymbolMappingRetryTick()
  return <span data-testid="mapping-retry-tick">{tick}</span>
}

function renderPage(locale: 'en' | 'fa' = 'en') {
  return render(
    <SettingsProvider>
      <I18nProvider preference={locale}>
        <AlertsPage />
      </I18nProvider>
    </SettingsProvider>,
  )
}

function renderPageWithProbe() {
  return render(
    <SettingsProvider>
      <I18nProvider preference="en">
        <UnreadProbe />
        <AlertsPage />
      </I18nProvider>
    </SettingsProvider>,
  )
}

async function openStatusDetails(): Promise<void> {
  await userEvent.setup().click(screen.getByTestId('alerts-status-details'))
}

class FakeNotification {
  static permission: NotificationPermission = 'default'
  static requestPermission = vi.fn(async () => 'granted' as NotificationPermission)
}

function stubNotification(permission: NotificationPermission): typeof FakeNotification {
  FakeNotification.permission = permission
  FakeNotification.requestPermission = vi.fn(async () => 'granted' as NotificationPermission)
  vi.stubGlobal('Notification', FakeNotification)
  return FakeNotification
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.documentElement.dir = ''
  document.documentElement.lang = 'en'
})

beforeEach(async () => {
  platform.current = 'web'
  native.setNativeBackgroundMonitoring.mockReset()
  native.openNotificationSettings.mockReset()
  native.readWindowsNotificationPermission.mockReset()
  native.readWindowsNotificationPermission.mockResolvedValue('granted')
  notificationPlugin.isPermissionGranted.mockReset()
  notificationPlugin.isPermissionGranted.mockResolvedValue(true)
  notificationPlugin.requestPermission.mockReset()
  notificationPlugin.requestPermission.mockResolvedValue('granted')
  await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
  await replaceAllAlerts([])
  await replaceAllTrades([])
  await replaceAllAlertEvents([])
  await clearPriceCache()
  priceState.refs = []
  priceState.reasons = []
  priceState.status = {
    provider: 'auto',
    activeProvider: null,
    lastSuccessAt: null,
    nextAllowedAt: null,
    monthlyUsage: null,
    error: null,
    priceSource: null,
    unmappedCount: 0,
  }
  priceState.refresh.mockReset()
  priceState.refresh.mockImplementation(async () => undefined)
})

describe('AlertsPage', () => {
  it('renders the status, rules and activity regions in order', () => {
    renderPage()

    expect(screen.getByRole('region', { name: 'Price status' })).toBe(
      screen.getByTestId('alerts-status'),
    )
    expect(screen.getByRole('region', { name: 'Active rules' })).toBe(
      screen.getByTestId('alerts-rules'),
    )
    expect(screen.getByRole('region', { name: 'Activity' })).toBe(
      screen.getByTestId('alerts-activity'),
    )

    const activity = screen.getByTestId('alerts-activity')
    const rules = screen.getByTestId('alerts-rules')
    expect(rules.compareDocumentPosition(activity) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('opens on Needs review when a review event exists', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    await seedEvent({
      kind: 'gap',
      symbol: 'SOL',
      price: 180,
      level: null,
      targetPrice: 200,
      stopPrice: 150,
      at: NOW - 2_000,
    })
    renderPage()

    const activity = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(activity).getAllByRole('listitem')).toHaveLength(1))
    expect(within(activity).getByRole('radio', { name: 'Needs review' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(within(activity).getByText('SOL')).toBeInTheDocument()
    expect(within(activity).queryByText('BTC')).not.toBeInTheDocument()
  })

  it('opens on All when there are no review events', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    await seedEvent({
      kind: 'level',
      symbol: 'ETH',
      price: 3000,
      level: 3000,
      at: NOW - 2_000,
      status: 'read',
      readAt: NOW - 1_500,
    })
    renderPage()

    const activity = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(activity).getAllByRole('listitem')).toHaveLength(2))
    expect(within(activity).getByRole('radio', { name: 'All' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('shows the provider status and refreshes on demand', async () => {
    priceState.status = {
      provider: 'auto',
      activeProvider: 'binance',
      lastSuccessAt: NOW,
      nextAllowedAt: null,
      monthlyUsage: null,
      error: null,
      priceSource: null,
      unmappedCount: 0,
    }
    const user = userEvent.setup()
    renderPage()

    const region = screen.getByTestId('alerts-status')
    expect(within(region).getByText('Auto')).toBeInTheDocument()
    expect(within(region).getByText('Binance')).toBeInTheDocument()
    expect(within(region).getByText(formatDateTime(NOW))).toBeInTheDocument()

    const refresh = within(region).getByRole('button', { name: 'Refresh prices' })
    expect(refresh).toBeEnabled()
    await user.click(refresh)
    expect(priceState.refresh).toHaveBeenCalledOnce()
  })

  it('opens the price status details sheet', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByTestId('alerts-status-details'))

    expect(screen.getByRole('dialog', { name: 'Price status' })).toBeInTheDocument()
    expect(screen.getByText('Provider')).toBeInTheDocument()
    expect(screen.getByTestId('alerts-background')).toBeInTheDocument()
  })

  it('shows the scheduler error message', () => {
    priceState.status = {
      provider: 'binance',
      activeProvider: null,
      lastSuccessAt: null,
      nextAllowedAt: null,
      monthlyUsage: null,
      error: 'rate-limit',
      priceSource: null,
      unmappedCount: 0,
    }
    renderPage()

    const region = screen.getByTestId('alerts-status')
    expect(within(region).getByText('Rate limit reached. Try again later.')).toBeInTheDocument()
  })

  it('watches active rules and open trades with levels', async () => {
    await seedAlert()
    await seedAlert({
      symbol: 'ETH',
      binanceSymbol: 'ETHUSDT',
      coingeckoId: null,
      level: 3000,
      enabled: false,
    })
    await seedTrade()
    await seedTrade({
      symbol: 'SOL',
      binanceSymbol: 'SOLUSDT',
      entryPrice: 100,
      targetPrice: 200,
      stopPrice: 80,
    })
    await seedTrade({
      symbol: 'XRP',
      binanceSymbol: 'XRPUSDT',
      status: 'closed',
      exitPrice: 1,
      closedAt: NOW,
    })
    await seedTrade({
      symbol: 'DOGE',
      binanceSymbol: 'DOGEUSDT',
      entryPrice: 0.1,
      targetPrice: 0.5,
      stopPrice: 0.05,
      isSample: true,
    })
    await seedTrade({
      symbol: 'EURUSD',
      market: 'forex',
      entryPrice: 1.1,
      targetPrice: 1.2,
      stopPrice: 1.0,
      binanceSymbol: null,
      coingeckoId: null,
    })
    await seedTrade({ symbol: 'UNMAPPED', binanceSymbol: null, coingeckoId: null })
    renderPage()

    await screen.findByText('68,000')
    expect(priceState.reasons).toContain('alerts')
    expect(priceState.refs.map((ref) => ref.key).sort()).toEqual([
      'binance:BTCUSDT',
      'binance:SOLUSDT',
    ])
    expect(priceState.refs.find((ref) => ref.key === 'binance:BTCUSDT')).toMatchObject({
      binanceSymbol: 'BTCUSDT',
      coingeckoId: 'bitcoin',
    })
  })

  it('shows the keyed CoinGecko monthly usage', () => {
    render(
      <I18nProvider preference="en">
        <AlertStatusStrip
          status={{
            provider: 'coingecko',
            activeProvider: 'coingecko',
            lastSuccessAt: null,
            nextAllowedAt: null,
            monthlyUsage: { used: 1234, limit: 10_000 },
            error: null,
            priceSource: null,
            unmappedCount: 0,
          }}
        />
      </I18nProvider>,
    )

    expect(screen.getByText('CoinGecko this month')).toBeInTheDocument()
    expect(screen.getByText('1,234 / 10,000')).toBeInTheDocument()
  })

  it('disables refresh while the manual cooldown is active', () => {
    const nextAllowedAt = Date.now() + 30_000
    priceState.status = {
      provider: 'auto',
      activeProvider: null,
      lastSuccessAt: null,
      nextAllowedAt,
      error: null,
      priceSource: null,
      unmappedCount: 0,
      monthlyUsage: null,
    }
    renderPage()

    const region = screen.getByTestId('alerts-status')
    expect(within(region).getByRole('button', { name: 'Refresh prices' })).toBeDisabled()
    expect(within(region).getByText(formatDateTime(nextAllowedAt))).toBeInTheDocument()
  })

  it('re-enables refresh when the manual cooldown expires', () => {
    vi.useFakeTimers()
    try {
      const nextAllowedAt = Date.now() + 2_000
      priceState.status = {
        provider: 'auto',
        activeProvider: null,
        lastSuccessAt: null,
        nextAllowedAt,
        error: null,
        priceSource: null,
        unmappedCount: 0,
        monthlyUsage: null,
      }
      renderPage()

      const region = screen.getByTestId('alerts-status')
      const refresh = within(region).getByRole('button', { name: 'Refresh prices' })
      expect(refresh).toBeDisabled()
      act(() => {
        vi.advanceTimersByTime(2_500)
      })
      expect(refresh).toBeEnabled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('disables refresh while a refresh is running', async () => {
    let finish: () => void = () => undefined
    priceState.refresh.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    const user = userEvent.setup()
    renderPage()

    const region = screen.getByTestId('alerts-status')
    await user.click(within(region).getByRole('button', { name: 'Refresh prices' }))
    await waitFor(() =>
      expect(within(region).getByRole('button', { name: 'Refreshing…' })).toBeDisabled(),
    )
    await act(async () => {
      finish()
    })
    await waitFor(() =>
      expect(within(region).getByRole('button', { name: 'Refresh prices' })).toBeEnabled(),
    )
  })

  it('shows loading instead of the empty states until the live queries resolve', async () => {
    renderPage()

    expect(screen.getAllByText('Loading…').length).toBeGreaterThan(0)
    expect(screen.queryByText('No alert rules yet')).not.toBeInTheDocument()

    expect(await screen.findByText('No alert rules yet')).toBeInTheDocument()
    expect(screen.getByText('No alerts yet')).toBeInTheDocument()
  })

  it('filters history by all, unread and event kind', async () => {
    await seedEvent({ kind: 'target', symbol: 'BTC', at: NOW - 1_000, status: 'unread' })
    await seedEvent({
      kind: 'level',
      symbol: 'ETH',
      price: 3000,
      level: 3000,
      at: NOW - 2_000,
      status: 'read',
      readAt: NOW - 1_500,
    })
    await seedEvent({
      kind: 'gap',
      symbol: 'SOL',
      price: 180,
      level: null,
      targetPrice: 200,
      stopPrice: 150,
      at: NOW - 3_000,
      status: 'resolved',
      resolution: 'target',
    })
    const user = userEvent.setup()
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(3))
    expect(within(history).getAllByRole('listitem')[0]).toHaveTextContent('Target hit')
    expect(within(history).getAllByRole('listitem')[1]).toHaveTextContent('Price level')
    expect(within(history).getAllByRole('listitem')[2]).toHaveTextContent('Both levels crossed')

    await user.click(within(history).getByRole('radio', { name: 'Unread' }))
    expect(within(history).getAllByRole('listitem')).toHaveLength(1)
    expect(within(history).getAllByRole('listitem')[0]).toHaveTextContent('Target hit')

    await user.click(within(history).getByRole('radio', { name: 'All' }))
    expect(within(history).getAllByRole('listitem')).toHaveLength(3)

    await chooseOption(user, within(history).getByLabelText('Event type'), 'Price level')
    expect(within(history).getAllByRole('listitem')).toHaveLength(1)
    expect(within(history).getAllByRole('listitem')[0]).toHaveTextContent('Price level')

    await chooseOption(user, within(history).getByLabelText('Event type'), 'All types')
    expect(within(history).getAllByRole('listitem')).toHaveLength(3)
  })

  it('marks every unread event as read and updates the badge count', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    await seedEvent({ symbol: 'ETH', price: 3000, level: 3000, at: NOW - 2_000 })
    const user = userEvent.setup()
    renderPageWithProbe()

    await waitFor(() => expect(screen.getByTestId('unread-count')).toHaveTextContent('2'))
    const history = screen.getByTestId('alerts-activity')
    await user.click(within(history).getByRole('button', { name: 'Mark all read' }))

    await waitFor(() => expect(screen.getByTestId('unread-count')).toHaveTextContent('0'))
    const events = await listAlertEvents()
    expect(events).toHaveLength(2)
    expect(events.every((event) => event.status === 'read')).toBe(true)
    expect(within(history).getByRole('button', { name: 'Mark all read' })).toBeDisabled()
  })

  it('deletes one history event and keeps the rest', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    await seedEvent({ symbol: 'ETH', price: 3000, level: 3000, at: NOW - 2_000 })
    const user = userEvent.setup()
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(2))
    await user.click(
      within(history).getByRole('button', { name: 'Delete Target hit event for BTC' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Delete alert event?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(1))
    expect(within(history).getByText('ETH')).toBeInTheDocument()
    expect((await listAlertEvents()).map((event) => event.symbol)).toEqual(['ETH'])
  })

  it('removes a deleted review event from the activity list', async () => {
    await seedEvent({
      kind: 'gap',
      symbol: 'SOL',
      price: 180,
      level: null,
      targetPrice: 200,
      stopPrice: 150,
      at: NOW - 1_000,
    })
    const user = userEvent.setup()
    renderPage()

    const activity = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(activity).getAllByRole('listitem')).toHaveLength(1))
    await user.click(
      within(activity).getByRole('button', { name: 'Delete Both levels crossed event for SOL' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Delete alert event?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(within(activity).getByText('No alerts yet')).toBeInTheDocument())
    expect(await listAlertEvents()).toEqual([])
  })

  it('clears all history after confirmation', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    await seedEvent({
      kind: 'gap',
      symbol: 'SOL',
      price: 180,
      level: null,
      targetPrice: 200,
      stopPrice: 150,
      at: NOW - 2_000,
    })
    const user = userEvent.setup()
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    await user.click(await within(history).findByRole('radio', { name: 'All' }))
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(2))
    await user.click(within(history).getByRole('button', { name: 'Clear history' }))

    const dialog = screen.getByRole('dialog', { name: 'Clear alert history?' })
    expect(
      within(dialog).getByText(
        'Delete all 2 history entries? Alert rules and journal trades are not affected. This cannot be undone.',
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Clear history' }))

    await waitFor(() => expect(within(history).getByText('No alerts yet')).toBeInTheDocument())
    expect(within(history).getByRole('button', { name: 'Clear history' })).toBeDisabled()
    expect(await listAlertEvents()).toEqual([])
  })

  it('keeps history when the clear confirmation is cancelled', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    const user = userEvent.setup()
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(1))
    await user.click(within(history).getByRole('button', { name: 'Clear history' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(history).getAllByRole('listitem')).toHaveLength(1)
    expect(await listAlertEvents()).toHaveLength(1)
  })

  it('shows only the newest 500 events', async () => {
    const events = Array.from({ length: 501 }, (_, index) => ({
      ...eventDraft({
        kind: 'level',
        symbol: `S${index}`,
        price: 100 + index,
        level: 100 + index,
        at: NOW + index,
      }),
      id: `event-${index}`,
      createdAt: NOW + index,
    }))
    await replaceAllAlertEvents(events)
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    expect(await within(history).findByText('S500')).toBeInTheDocument()
    expect(within(history).getAllByRole('listitem')).toHaveLength(500)
    expect(within(history).queryByText('S0')).not.toBeInTheDocument()
  }, 15_000)

  it.each([
    ['target', 'Close at target 70,000', 70_000, 'target'],
    ['stop', 'Close at stop 60,000', 60_000, 'stop'],
  ] as const)('closes a gap review at the %s level', async (_, label, level, resolution) => {
    const trade = await seedTrade()
    const event = await seedEvent({
      kind: 'gap',
      tradeId: trade.id,
      direction: 'long',
      price: 65_000,
      level: null,
      targetPrice: 70_000,
      stopPrice: 60_000,
      at: NOW,
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    await user.click(await within(review).findByRole('button', { name: label }))

    await waitFor(async () => {
      const updated = await getTrade(trade.id)
      expect(updated).toMatchObject({ status: 'closed', exitPrice: level, closedAt: NOW })
      expect(updated?.tags).not.toContain(AUTO_CLOSED_TAG)
    })
    await waitFor(async () => {
      const events = await listAlertEvents()
      expect(events.find((entry) => entry.id === event.id)).toMatchObject({
        status: 'resolved',
        resolution,
      })
    })
    await waitFor(() =>
      expect(within(review).queryByRole('button', { name: label })).not.toBeInTheDocument(),
    )
  })

  it('disables gap close actions while a close is in flight', async () => {
    const trade = await seedTrade()
    await seedEvent({
      kind: 'gap',
      tradeId: trade.id,
      direction: 'long',
      price: 65_000,
      level: null,
      targetPrice: 70_000,
      stopPrice: 60_000,
      at: NOW,
    })
    const otherTrade = await seedTrade({
      symbol: 'SOL',
      entryPrice: 100,
      targetPrice: 120,
      stopPrice: 90,
      binanceSymbol: 'SOLUSDT',
    })
    await seedEvent({
      kind: 'gap',
      tradeId: otherTrade.id,
      direction: 'long',
      symbol: 'SOL',
      price: 110,
      level: null,
      targetPrice: 120,
      stopPrice: 90,
      at: NOW - 1_000,
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    const originalTransaction = db.transaction.bind(db) as unknown as (
      ...args: unknown[]
    ) => Promise<unknown>
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const spy = vi
      .spyOn(db, 'transaction')
      .mockImplementationOnce(((...args: unknown[]) =>
        gate.then(() => originalTransaction(...args))) as never)
    try {
      await user.click(
        await within(review).findByRole('button', { name: 'Close at target 70,000' }),
      )
      const targetButton = await within(review).findByRole('button', {
        name: 'Close at target 70,000',
      })
      await waitFor(() => expect(targetButton).toBeDisabled())
      expect(targetButton).toHaveAttribute('aria-busy', 'true')
      expect(within(review).getByRole('button', { name: 'Close at stop 60,000' })).toBeDisabled()
      expect(within(review).getByRole('button', { name: 'Close at target 120' })).toBeDisabled()
      expect(within(review).getByRole('button', { name: 'Close at stop 90' })).toBeDisabled()
      const dismissButtons = within(review).getAllByRole('button', { name: 'Dismiss' })
      expect(dismissButtons[0]).toBeDisabled()
      expect(dismissButtons[1]).toBeEnabled()

      await act(async () => {
        release()
        await Promise.resolve()
      })
      await waitFor(async () => {
        expect(await getTrade(trade.id)).toMatchObject({
          status: 'closed',
          exitPrice: 70_000,
          closedAt: NOW,
        })
      })
      await waitFor(() =>
        expect(within(review).getByRole('button', { name: 'Close at target 120' })).toBeEnabled(),
      )
      expect(within(review).getByRole('button', { name: 'Close at stop 90' })).toBeEnabled()
    } finally {
      release()
      spy.mockRestore()
    }
  })

  it('disables gap close actions after the trade levels change', async () => {
    const trade = await seedTrade()
    await seedEvent({
      kind: 'gap',
      tradeId: trade.id,
      direction: 'long',
      price: 65_000,
      level: null,
      targetPrice: 70_000,
      stopPrice: 60_000,
      at: NOW,
    })
    await updateTrade(trade.id, { targetPrice: 71_000 })
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    expect(
      await within(review).findByRole('button', { name: 'Close at target 70,000' }),
    ).toBeDisabled()
    expect(within(review).getByText(/This trade changed after the gap/)).toBeInTheDocument()
    expect((await getTrade(trade.id))?.status).toBe('open')
  })

  it('disables gap close actions when the trade direction does not match the event', async () => {
    const trade = await seedTrade()
    await seedEvent({
      kind: 'gap',
      tradeId: trade.id,
      direction: 'short',
      price: 65_000,
      level: null,
      targetPrice: 70_000,
      stopPrice: 60_000,
      at: NOW,
    })
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    expect(
      await within(review).findByRole('button', { name: 'Close at target 70,000' }),
    ).toBeDisabled()
    expect(within(review).getByText(/This trade changed after the gap/)).toBeInTheDocument()
    expect((await getTrade(trade.id))?.status).toBe('open')
  })

  it('rejects a gap close when the trade direction changed after rendering', async () => {
    const trade = await seedTrade()
    const event = await seedEvent({
      kind: 'gap',
      tradeId: trade.id,
      direction: 'long',
      price: 65_000,
      level: null,
      targetPrice: 70_000,
      stopPrice: 60_000,
      at: NOW,
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    const button = await within(review).findByRole('button', { name: 'Close at target 70,000' })
    const getTradeSpy = vi
      .spyOn(db.trades, 'get')
      .mockResolvedValueOnce({ ...trade, direction: 'short' })
    try {
      await user.click(button)
      await waitFor(() =>
        expect(within(review).getByText(/This trade changed after the gap/)).toBeInTheDocument(),
      )
      expect((await getTrade(trade.id))?.status).toBe('open')
      expect(await getAlertEvent(event.id)).toMatchObject({
        status: 'dismissed',
        resolution: 'dismiss',
      })
    } finally {
      getTradeSpy.mockRestore()
    }
  })

  it('refreshes and dismisses a stale review', async () => {
    const trade = await seedTrade()
    const event = await seedEvent({
      kind: 'stale',
      tradeId: trade.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    await user.click(await within(review).findByRole('button', { name: 'Refresh price' }))
    expect(priceState.refresh).toHaveBeenCalledOnce()

    await user.click(within(review).getByRole('button', { name: 'Dismiss' }))
    await waitFor(async () => {
      const events = await listAlertEvents()
      expect(events.find((entry) => entry.id === event.id)).toMatchObject({
        status: 'dismissed',
        resolution: 'dismiss',
      })
    })
    await waitFor(() =>
      expect(
        within(review).queryByRole('button', { name: 'Refresh price' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('clears a stale review after a successful refresh with a fresh price', async () => {
    const trade = await seedTrade()
    const event = await seedEvent({
      kind: 'stale',
      tradeId: trade.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    priceState.refresh.mockImplementationOnce(async () => {
      await putPriceCache([cachedPrice()])
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    await user.click(await within(review).findByRole('button', { name: 'Refresh price' }))

    await waitFor(async () => {
      const events = await listAlertEvents()
      expect(events.find((entry) => entry.id === event.id)).toMatchObject({
        status: 'resolved',
        resolution: 'refresh',
      })
    })
    await waitFor(() =>
      expect(
        within(review).queryByRole('button', { name: 'Refresh price' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('keeps a stale review when the refreshed price is still stale', async () => {
    const trade = await seedTrade()
    const event = await seedEvent({
      kind: 'stale',
      tradeId: trade.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    priceState.refresh.mockImplementationOnce(async () => {
      await putPriceCache([cachedPrice({ fetchedAt: Date.now() - STALE_MS - 1_000 })])
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    await user.click(await within(review).findByRole('button', { name: 'Refresh price' }))
    await waitFor(() => expect(priceState.refresh).toHaveBeenCalledOnce())
    await act(async () => {
      await Promise.resolve()
    })

    const events = await listAlertEvents()
    expect(events.find((entry) => entry.id === event.id)).toMatchObject({ status: 'unread' })
    expect(within(review).getByRole('button', { name: 'Refresh price' })).toBeInTheDocument()
  })

  it('disables the stale review refresh during the manual cooldown', async () => {
    priceState.status = {
      provider: 'auto',
      activeProvider: null,
      lastSuccessAt: null,
      nextAllowedAt: Date.now() + 30_000,
      error: null,
      priceSource: null,
      unmappedCount: 0,
      monthlyUsage: null,
    }
    const trade = await seedTrade()
    await seedEvent({
      kind: 'stale',
      tradeId: trade.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    expect(await within(review).findByRole('button', { name: 'Refresh price' })).toBeDisabled()
  })

  it('disables the stale review refresh while a refresh is running', async () => {
    const trade = await seedTrade()
    await seedEvent({
      kind: 'stale',
      tradeId: trade.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    let finish: () => void = () => undefined
    priceState.refresh.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    const status = screen.getByTestId('alerts-status')
    await user.click(within(status).getByRole('button', { name: 'Refresh prices' }))
    await waitFor(() =>
      expect(within(review).getByRole('button', { name: 'Refresh price' })).toBeDisabled(),
    )
    await act(async () => {
      finish()
    })
    await waitFor(() =>
      expect(within(review).getByRole('button', { name: 'Refresh price' })).toBeEnabled(),
    )
  })

  it('resolves a review event after saving an edited trade', async () => {
    const trade = await seedTrade()
    const event = await seedEvent({
      kind: 'conflict',
      tradeId: trade.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    await user.click(await within(review).findByRole('button', { name: 'Edit trade' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit BTC' })
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(async () => {
      const events = await listAlertEvents()
      expect(events.find((entry) => entry.id === event.id)).toMatchObject({
        status: 'resolved',
        resolution: 'edit',
      })
    })
    await waitFor(() =>
      expect(within(review).queryByRole('button', { name: 'Edit trade' })).not.toBeInTheDocument(),
    )
  })

  it('resolves a review event after saving an edited rule', async () => {
    const rule = await seedAlert()
    const event = await seedEvent({
      kind: 'stale',
      ruleId: rule.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    await user.click(await within(review).findByRole('button', { name: 'Edit alert' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit BTC alert' })
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(async () => {
      const events = await listAlertEvents()
      expect(events.find((entry) => entry.id === event.id)).toMatchObject({
        status: 'resolved',
        resolution: 'edit',
      })
    })
    await waitFor(() =>
      expect(within(review).queryByRole('button', { name: 'Edit alert' })).not.toBeInTheDocument(),
    )
  })

  it('opens the trade form from a conflict review', async () => {
    const trade = await seedTrade()
    await seedEvent({
      kind: 'conflict',
      tradeId: trade.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    expect(within(review).queryByRole('button', { name: /Close at/ })).not.toBeInTheDocument()
    await user.click(await within(review).findByRole('button', { name: 'Edit trade' }))

    expect(await screen.findByRole('dialog', { name: 'Edit BTC' })).toBeInTheDocument()
  })

  it('opens the rule form from a stale rule review', async () => {
    const rule = await seedAlert()
    await seedEvent({
      kind: 'stale',
      ruleId: rule.id,
      price: 65_000,
      level: null,
      at: NOW,
    })
    const user = userEvent.setup()
    renderPage()

    const review = await screen.findByTestId('alerts-activity')
    await user.click(await within(review).findByRole('button', { name: 'Edit alert' }))

    expect(await screen.findByRole('dialog', { name: 'Edit BTC alert' })).toBeInTheDocument()
  })

  it('renders in Persian and right-to-left', async () => {
    renderPage('fa')

    expect(screen.getByRole('region', { name: 'وضعیت قیمت' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'قواعد فعال' })).toBeInTheDocument()
    expect(await screen.findByText('هنوز قاعدهٔ هشداری ندارید')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'به‌روزرسانی قیمت‌ها' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })
})

describe('AlertsPage notification permission', () => {
  it('shows the unsupported state without a request button', async () => {
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alert-notifications')
    expect(within(card).getByRole('status')).toHaveTextContent('Not supported')
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
  })

  it('requests permission from the default state and shows the granted status', async () => {
    const fake = stubNotification('default')
    const user = userEvent.setup()
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alert-notifications')
    expect(within(card).getByRole('status')).toHaveTextContent('Not requested')

    await user.click(within(card).getByRole('button', { name: 'Enable notifications' }))

    expect(fake.requestPermission).toHaveBeenCalledOnce()
    await waitFor(() => expect(within(card).getByRole('status')).toHaveTextContent('Allowed'))
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the blocked state after a denied web request', async () => {
    const fake = stubNotification('default')
    fake.requestPermission = vi.fn(async (): Promise<NotificationPermission> => 'denied')
    const user = userEvent.setup()
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alert-notifications')
    await user.click(within(card).getByRole('button', { name: 'Enable notifications' }))

    await waitFor(() => expect(within(card).getByRole('status')).toHaveTextContent('Blocked'))
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
    expect(within(card).getByRole('alert')).toHaveTextContent(
      'Notifications are blocked. Allow them for this site in your browser settings, then reload.',
    )
  })

  it.each([
    ['granted', 'Allowed'],
    ['denied', 'Blocked'],
  ] as const)('shows the %s state without a request button', async (permission, label) => {
    stubNotification(permission)
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alert-notifications')
    expect(within(card).getByRole('status')).toHaveTextContent(label)
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
  })

  it('localizes the permission line', async () => {
    stubNotification('default')
    renderPage('fa')
    await openStatusDetails()

    const card = screen.getByRole('region', { name: 'اعلان‌های هشدار (در حال باز بودن برنامه)' })
    expect(within(card).getByRole('status')).toHaveTextContent('درخواست نشده')
    expect(within(card).getByRole('button', { name: 'فعال‌سازی اعلان‌ها' })).toBeInTheDocument()
  })
})

describe('AlertsPage background monitoring', () => {
  it('disables the card in the browser with an explanation', async () => {
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alerts-background')
    const toggle = within(card).getByRole('switch', { name: 'Enable background monitoring' })

    expect(toggle).toBeDisabled()
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(within(card).getByText(/not available in the browser/i)).toBeInTheDocument()
  })

  it('shows the Android 15-minute cadence', async () => {
    platform.current = 'android'
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alerts-background')
    await waitFor(() => expect(notificationPlugin.isPermissionGranted).toHaveBeenCalled())
    expect(within(card).getByRole('switch', { name: 'Enable background monitoring' })).toBeEnabled()
    expect(within(card).getByText(/every 15 minutes/i)).toBeInTheDocument()
  })

  it('explains that background monitoring is unavailable on iOS', async () => {
    platform.current = 'ios'
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alerts-background')
    expect(
      within(card).getByText(
        'Background monitoring is not available on iOS. Alerts still appear while the app is open.',
      ),
    ).toBeInTheDocument()
  })

  it('shows the Windows 5-minute tray cadence', async () => {
    platform.current = 'windows'
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alerts-background')
    await waitFor(() => expect(native.readWindowsNotificationPermission).toHaveBeenCalled())
    expect(within(card).getByRole('switch', { name: 'Enable background monitoring' })).toBeEnabled()
    expect(within(card).getByText(/every 5 minutes/i)).toBeInTheDocument()
    expect(within(card).queryByText(/every 15 minutes/i)).not.toBeInTheDocument()
  })

  it('requests permission, persists and schedules when enabled', async () => {
    platform.current = 'android'
    notificationPlugin.isPermissionGranted.mockResolvedValue(false)
    const user = userEvent.setup()
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alerts-background')
    const toggle = within(card).getByRole('switch', { name: 'Enable background monitoring' })
    await waitFor(() => expect(notificationPlugin.isPermissionGranted).toHaveBeenCalled())
    expect(toggle).toHaveAttribute('aria-checked', 'false')

    await user.click(toggle)

    expect(notificationPlugin.requestPermission).toHaveBeenCalledOnce()
    await waitFor(() => expect(native.setNativeBackgroundMonitoring).toHaveBeenCalledWith(true))
    await waitFor(async () => {
      expect((await getPreferences()).backgroundMonitoring).toBe(true)
    })
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))
  })

  it('keeps the toggle off and explains a denied permission request', async () => {
    platform.current = 'android'
    notificationPlugin.isPermissionGranted.mockResolvedValue(false)
    notificationPlugin.requestPermission.mockResolvedValue('denied')
    const user = userEvent.setup()
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alerts-background')
    const toggle = within(card).getByRole('switch', { name: 'Enable background monitoring' })
    await waitFor(() => expect(notificationPlugin.isPermissionGranted).toHaveBeenCalled())

    await user.click(toggle)

    expect(await within(card).findByRole('alert')).toHaveTextContent(
      'Notifications are blocked. Allow them in system settings, then return here.',
    )
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(native.setNativeBackgroundMonitoring).not.toHaveBeenCalled()
    expect((await getPreferences()).backgroundMonitoring).toBe(false)

    await user.click(
      within(screen.getByTestId('alert-notifications')).getByRole('button', {
        name: 'Open settings',
      }),
    )
    expect(native.openNotificationSettings).toHaveBeenCalledOnce()
  })

  it('persists off and cancels scheduling when disabled', async () => {
    platform.current = 'android'
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      language: 'en',
      backgroundMonitoring: true,
    })
    const user = userEvent.setup()
    renderPage()
    await openStatusDetails()

    const card = screen.getByTestId('alerts-background')
    const toggle = within(card).getByRole('switch', { name: 'Enable background monitoring' })
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))

    await user.click(toggle)

    expect(notificationPlugin.requestPermission).not.toHaveBeenCalled()
    await waitFor(() => expect(native.setNativeBackgroundMonitoring).toHaveBeenCalledWith(false))
    await waitFor(async () => {
      expect((await getPreferences()).backgroundMonitoring).toBe(false)
    })
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'))
  })

  it('localizes the background card', async () => {
    platform.current = 'android'
    renderPage('fa')
    await openStatusDetails()

    const card = screen.getByRole('region', { name: 'پایش پس‌زمینه' })
    expect(
      within(card).getByRole('switch', { name: 'فعال‌سازی پایش پس‌زمینه' }),
    ).toBeInTheDocument()
    expect(within(card).getByText(/15 دقیقه/)).toBeInTheDocument()
  })
})

describe('AlertsPage mapping failures', () => {
  it('shows the mapping failure notice and retries auto-mapping', async () => {
    reportSymbolMappingFailure('BTC', 'network', Date.now() + 30_000)
    const user = userEvent.setup()
    const { unmount } = render(
      <SettingsProvider>
        <I18nProvider preference="en">
          <MappingRetryProbe />
          <AlertsPage />
        </I18nProvider>
      </SettingsProvider>,
    )

    expect(await screen.findByText(/Could not automatically map BTC/)).toBeInTheDocument()
    expect(screen.getByTestId('mapping-retry-tick')).toHaveTextContent('0')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(screen.getByTestId('mapping-retry-tick')).toHaveTextContent('1')
    unmount()
  })
})

describe('AlertsPage status truth', () => {
  it('shows No active checks instead of waiting when there are no refs', async () => {
    renderPage()

    const region = screen.getByTestId('alerts-status')
    expect(within(region).getByText('No active checks')).toBeInTheDocument()
    expect(within(region).queryByText('Waiting for first sync')).not.toBeInTheDocument()

    await openStatusDetails()
    const dialog = screen.getByRole('dialog', { name: 'Price status' })
    expect(within(dialog).getByText('No active checks')).toBeInTheDocument()
  })

  it('shows cache source, active provider and cache timestamp without waiting', async () => {
    const cachedAt = Date.now() - 60_000
    priceState.status = {
      provider: 'auto',
      activeProvider: 'binance',
      lastSuccessAt: cachedAt,
      nextAllowedAt: null,
      error: null,
      priceSource: 'cache',
      unmappedCount: 0,
      monthlyUsage: null,
    }
    await seedAlert()
    renderPage()

    const region = screen.getByTestId('alerts-status')
    expect(await within(region).findByText('Prices from cache')).toBeInTheDocument()
    expect(within(region).getByText('Binance')).toBeInTheDocument()
    expect(within(region).getByText(formatDateTime(cachedAt))).toBeInTheDocument()
    expect(within(region).queryByText('Waiting for first sync')).not.toBeInTheDocument()

    await openStatusDetails()
    const dialog = screen.getByRole('dialog', { name: 'Price status' })
    expect(within(dialog).getByText('Price source')).toBeInTheDocument()
    expect(within(dialog).getByText('Cache')).toBeInTheDocument()
  })

  it('clears an expired manual cooldown error', () => {
    priceState.status = {
      provider: 'auto',
      activeProvider: null,
      lastSuccessAt: null,
      nextAllowedAt: Date.now() - 1_000,
      error: 'manual-cooldown',
      priceSource: null,
      unmappedCount: 0,
      monthlyUsage: null,
    }
    renderPage()

    const region = screen.getByTestId('alerts-status')
    expect(within(region).queryByText('Refresh is on cooldown.')).not.toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Refresh prices' })).toBeEnabled()
  })

  it('shows live source and unmapped error details', async () => {
    priceState.status = {
      provider: 'coingecko',
      activeProvider: 'coingecko',
      lastSuccessAt: Date.now() - 5_000,
      nextAllowedAt: null,
      error: 'unmapped',
      priceSource: 'live',
      unmappedCount: 2,
      monthlyUsage: null,
    }
    renderPage()

    const region = screen.getByTestId('alerts-status')
    expect(
      await within(region).findByText('Some symbols are not mapped to the selected provider.'),
    ).toBeInTheDocument()
    expect(within(region).getByText('2 not mapped')).toBeInTheDocument()

    await openStatusDetails()
    const dialog = screen.getByRole('dialog', { name: 'Price status' })
    expect(within(dialog).getByText('2')).toBeInTheDocument()
    expect(within(dialog).getByText('Unmapped symbols')).toBeInTheDocument()
  })
})

describe('AlertsPage notes and review feedback', () => {
  it('shows event note snapshots in history rows', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000, note: 'History note' })
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    expect(await within(history).findByText('History note')).toBeInTheDocument()
  })

  it('shows event note snapshots in review cards', async () => {
    await seedEvent({
      kind: 'gap',
      symbol: 'SOL',
      price: 180,
      level: null,
      targetPrice: 200,
      stopPrice: 150,
      at: NOW - 1_000,
      note: 'Review note',
    })
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    expect(await within(history).findByText('Review note')).toBeInTheDocument()
  })

  it('shows stale rule and trade review copy separately', async () => {
    const trade = await seedTrade()
    const rule = await seedAlert()
    await seedEvent({ kind: 'stale', tradeId: trade.id, price: 65_000, level: null, at: NOW })
    await seedEvent({ kind: 'stale', ruleId: rule.id, price: 65_000, level: null, at: NOW })
    renderPage()

    const activity = await screen.findByTestId('alerts-activity')
    expect(
      await within(activity).findByText(/so this alert rule was not checked/),
    ).toBeInTheDocument()
    expect(within(activity).getByText(/so nothing was closed/)).toBeInTheDocument()
  })

  it('explains conflict review actions without promising a close action', async () => {
    const trade = await seedTrade()
    await seedEvent({ kind: 'conflict', tradeId: trade.id, price: 65_000, level: null, at: NOW })
    renderPage()

    const activity = await screen.findByTestId('alerts-activity')
    expect(await within(activity).findByText(/Edit the trade if needed/)).toBeInTheDocument()
    expect(within(activity).queryByText(/before closing/)).not.toBeInTheDocument()
  })

  it('shows loading, stale feedback and re-enables refresh after completion', async () => {
    const trade = await seedTrade()
    await seedEvent({ kind: 'stale', tradeId: trade.id, price: 65_000, level: null, at: NOW })
    let finish: () => void = () => undefined
    priceState.refresh.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    const user = userEvent.setup()
    renderPage()

    const activity = await screen.findByTestId('alerts-activity')
    await user.click(await within(activity).findByRole('button', { name: 'Refresh price' }))
    expect(await within(activity).findByRole('button', { name: 'Refreshing…' })).toBeDisabled()

    await act(async () => {
      finish()
      await Promise.resolve()
    })
    expect(
      await within(activity).findByText('The price is still stale. Try again shortly.'),
    ).toBeInTheDocument()
    expect(within(activity).getByRole('button', { name: 'Refresh price' })).toBeEnabled()
  })

  it('surfaces a failed review refresh', async () => {
    const trade = await seedTrade()
    await seedEvent({ kind: 'stale', tradeId: trade.id, price: 65_000, level: null, at: NOW })
    priceState.refresh.mockRejectedValueOnce(new Error('offline'))
    const user = userEvent.setup()
    renderPage()

    const activity = await screen.findByTestId('alerts-activity')
    await user.click(await within(activity).findByRole('button', { name: 'Refresh price' }))

    expect(
      await within(activity).findByText('Could not refresh the price. Try again.'),
    ).toBeInTheDocument()
    expect(within(activity).getByRole('button', { name: 'Refresh price' })).toBeEnabled()
  })

  it('shows cooldown feedback after a cooldown-blocked review refresh', async () => {
    const trade = await seedTrade()
    await seedEvent({ kind: 'stale', tradeId: trade.id, price: 65_000, level: null, at: NOW })
    priceState.refresh.mockImplementationOnce(async () => {
      priceState.status = {
        ...priceState.status,
        error: 'manual-cooldown',
        nextAllowedAt: Date.now() + 30_000,
      }
    })
    const user = userEvent.setup()
    renderPage()

    const activity = await screen.findByTestId('alerts-activity')
    await user.click(await within(activity).findByRole('button', { name: 'Refresh price' }))

    expect(await within(activity).findByText(/cooldown/i)).toBeInTheDocument()
  })

  it('keeps a single event when its delete confirmation is cancelled', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    const user = userEvent.setup()
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(1))
    await user.click(
      within(history).getByRole('button', { name: 'Delete Target hit event for BTC' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Delete alert event?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    expect(within(history).getAllByRole('listitem')).toHaveLength(1)
    expect(await listAlertEvents()).toHaveLength(1)
  })

  it('keeps dedupe claims when deleting an event', async () => {
    const event = await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    await claimAlertDedupeRow({
      key: `target|${event.id}|68000`,
      kind: 'target',
      ownerId: null,
      createdAt: NOW,
      updatedAt: NOW,
      configKey: null,
    })
    const user = userEvent.setup()
    renderPage()

    const history = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(1))
    await user.click(
      within(history).getByRole('button', { name: 'Delete Target hit event for BTC' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Delete alert event?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(async () => expect(await listAlertEvents()).toHaveLength(0))
    expect(await listAlertDedupe()).toHaveLength(1)
  })
})

describe('AlertsPage persistence feedback', () => {
  it('reports a failed rule toggle without changing the rule', async () => {
    const rule = await seedAlert()
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('68,000')
    const spy = vi.spyOn(db.priceAlerts, 'put').mockRejectedValueOnce(new Error('write failed'))
    try {
      await user.click(screen.getByRole('button', { name: defaultRuleLabels.pause }))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not update this alert. Try again.',
      )
      expect(screen.getByRole('button', { name: defaultRuleLabels.pause })).toBeInTheDocument()
      expect((await db.priceAlerts.get(rule.id))?.enabled).toBe(true)
    } finally {
      spy.mockRestore()
    }
  })

  it('keeps the rule delete sheet open with an error when delete fails', async () => {
    await seedAlert()
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: defaultRuleLabels.delete }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete alert' })
    const spy = vi.spyOn(db.priceAlerts, 'delete').mockRejectedValueOnce(new Error('delete failed'))
    try {
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Could not delete this alert. Try again.',
      )
      expect(screen.getByRole('dialog', { name: 'Delete alert' })).toBeInTheDocument()
      expect(await screen.findByText('68,000')).toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })

  it('keeps the trade alert sheet open with an error when clearing levels fails', async () => {
    const trade = await seedTrade()
    const user = userEvent.setup()
    renderPage()
    await user.click(
      await screen.findByRole('button', {
        name: tradeAlertDeleteLabel('BTC', 'Long', NOW - 3_600_000),
      }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Delete trade alert?' })
    const spy = vi.spyOn(db.trades, 'put').mockRejectedValueOnce(new Error('write failed'))
    try {
      await user.click(within(dialog).getByRole('button', { name: 'Delete alert' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Could not remove these trade levels. Try again.',
      )
      expect(screen.getByRole('dialog', { name: 'Delete trade alert?' })).toBeInTheDocument()
      expect((await getTrade(trade.id))?.targetPrice).toBe(70000)
    } finally {
      spy.mockRestore()
    }
  })

  it('keeps a single event sheet open with an error when delete fails', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    const user = userEvent.setup()
    renderPage()
    const history = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(1))
    await user.click(
      within(history).getByRole('button', { name: 'Delete Target hit event for BTC' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Delete alert event?' })
    const spy = vi.spyOn(db.alertEvents, 'delete').mockRejectedValueOnce(new Error('delete failed'))
    try {
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Could not delete this alert event. Try again.',
      )
      expect(screen.getByRole('dialog', { name: 'Delete alert event?' })).toBeInTheDocument()
      expect(await listAlertEvents()).toHaveLength(1)
    } finally {
      spy.mockRestore()
    }
  })

  it('keeps the clear history sheet open with an error when clear fails', async () => {
    await seedEvent({ symbol: 'BTC', at: NOW - 1_000 })
    const user = userEvent.setup()
    renderPage()
    const history = await screen.findByTestId('alerts-activity')
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(1))
    await user.click(within(history).getByRole('button', { name: 'Clear history' }))
    const dialog = await screen.findByRole('dialog', { name: 'Clear alert history?' })
    const spy = vi.spyOn(db.alertEvents, 'clear').mockRejectedValueOnce(new Error('clear failed'))
    try {
      await user.click(within(dialog).getByRole('button', { name: 'Clear history' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Could not clear alert history. Try again.',
      )
      expect(screen.getByRole('dialog', { name: 'Clear alert history?' })).toBeInTheDocument()
      expect(await listAlertEvents()).toHaveLength(1)
    } finally {
      spy.mockRestore()
    }
  })

  it('reports a failed review dismiss', async () => {
    const trade = await seedTrade()
    await seedEvent({ kind: 'stale', tradeId: trade.id, price: 65_000, level: null, at: NOW })
    const user = userEvent.setup()
    renderPage()
    const activity = await screen.findByTestId('alerts-activity')
    const spy = vi.spyOn(db.alertEvents, 'update').mockRejectedValueOnce(new Error('write failed'))
    try {
      await user.click(await within(activity).findByRole('button', { name: 'Dismiss' }))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not update this alert. Try again.',
      )
      expect(await listAlertEvents()).toHaveLength(1)
    } finally {
      spy.mockRestore()
    }
  })
})
