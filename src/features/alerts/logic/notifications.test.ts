import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AlertEvent } from '@/data/models/price'
import { en } from '@/i18n/en'
import { fa } from '@/i18n/fa'
import { createTranslator } from '@/i18n/translate'
import { resetIntlContext, setIntlContext } from '@/lib/intl'
import {
  buildGroupedNotification,
  clearNotificationFailure,
  getNotificationFailure,
  NOTIFICATION_FAILURE_TTL_MS,
  showNotification,
} from './notifications'

const platform = vi.hoisted(() => ({ current: 'web' as string }))

vi.mock('@/lib/version', () => ({
  get APP_PLATFORM() {
    return platform.current
  },
}))

const plugin = vi.hoisted(() => ({
  isPermissionGranted: vi.fn(async () => true),
  sendNotification: vi.fn(),
}))

vi.mock('@tauri-apps/plugin-notification', () => plugin)

const core = vi.hoisted(() => ({
  invoke: vi.fn<(command: string, args?: Record<string, unknown>) => Promise<unknown>>(
    async () => undefined,
  ),
}))

vi.mock('@tauri-apps/api/core', () => core)

const NOW = 1_700_000_000_000

const PAYLOAD = {
  title: 'ClyTrade alerts',
  body: 'BTC · Target hit · 70000',
  tag: 'clytrade-alerts',
}

function event(overrides: Partial<AlertEvent> = {}): AlertEvent {
  return {
    id: 'event-1',
    kind: 'target',
    tradeId: null,
    ruleId: null,
    symbol: 'BTC',
    price: 70_000,
    level: 70_000,
    targetPrice: 70_000,
    stopPrice: null,
    at: NOW,
    provider: 'binance',
    status: 'unread',
    resolution: null,
    readAt: null,
    createdAt: NOW,
    ...overrides,
  }
}

class FakeNotification {
  static permission: NotificationPermission = 'granted'
  static instances: FakeNotification[] = []

  title: string
  options: NotificationOptions | undefined
  onclick: (() => void) | null = null

  constructor(title: string, options?: NotificationOptions) {
    this.title = title
    this.options = options
    FakeNotification.instances.push(this)
  }
}

function stubNotification(permission: NotificationPermission): typeof FakeNotification {
  FakeNotification.permission = permission
  FakeNotification.instances = []
  vi.stubGlobal('Notification', FakeNotification)
  return FakeNotification
}

const originalUserAgent = Object.getOwnPropertyDescriptor(navigator, 'userAgent')
const originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker')

function stubMobileUserAgent(): void {
  Object.defineProperty(navigator, 'userAgent', {
    value:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
    configurable: true,
  })
}

function stubServiceWorker(registration: unknown): void {
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { ready: Promise.resolve(registration) },
    configurable: true,
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  clearNotificationFailure()
  resetIntlContext()
  if (originalUserAgent) {
    Object.defineProperty(navigator, 'userAgent', originalUserAgent)
  } else {
    delete (navigator as unknown as Record<string, unknown>).userAgent
  }
  if (originalServiceWorker) {
    Object.defineProperty(navigator, 'serviceWorker', originalServiceWorker)
  } else {
    delete (navigator as unknown as Record<string, unknown>).serviceWorker
  }
  delete window.ClyTradeNative
})

beforeEach(() => {
  platform.current = 'web'
  plugin.isPermissionGranted.mockReset()
  plugin.isPermissionGranted.mockResolvedValue(true)
  plugin.sendNotification.mockReset()
  core.invoke.mockReset()
  core.invoke.mockResolvedValue(undefined)
  FakeNotification.permission = 'granted'
  FakeNotification.instances = []
})

describe('buildGroupedNotification', () => {
  it('returns null when there are no events', () => {
    expect(buildGroupedNotification([], createTranslator(en))).toBeNull()
  })

  it('builds the localized title, one item and the group tag', () => {
    expect(buildGroupedNotification([event()], createTranslator(en))).toEqual(PAYLOAD)
  })

  it('lists five items and summarizes the rest', () => {
    const events = Array.from({ length: 7 }, (_, index) =>
      event({
        id: `event-${index}`,
        symbol: `S${index + 1}`,
        price: 100 + index,
        level: 100 + index,
      }),
    )

    const payload = buildGroupedNotification(events, createTranslator(en))
    const lines = payload?.body.split('\n') ?? []

    expect(lines).toHaveLength(6)
    expect(lines[0]).toBe('S1 · Target hit · 100')
    expect(lines[4]).toBe('S5 · Target hit · 104')
    expect(lines[5]).toBe('+2 more')
    expect(payload?.body).not.toContain('S6')
  })

  it('does not add a more suffix for exactly five items', () => {
    const events = Array.from({ length: 5 }, (_, index) =>
      event({
        id: `event-${index}`,
        symbol: `S${index + 1}`,
        price: 100 + index,
        level: 100 + index,
      }),
    )

    const payload = buildGroupedNotification(events, createTranslator(en))

    expect(payload?.body.split('\n')).toHaveLength(5)
    expect(payload?.body).not.toContain('more')
  })

  it('appends the snapshotted note to the notification item', () => {
    const payload = buildGroupedNotification(
      [event({ note: '  Watch the breakout  ' })],
      createTranslator(en),
    )

    expect(payload?.body).toBe('BTC · Target hit · 70000 · Watch the breakout')
  })

  it('falls back to the current price when an event has no level', () => {
    const payload = buildGroupedNotification(
      [event({ kind: 'stale', level: null, price: 65_000 })],
      createTranslator(en),
    )

    expect(payload?.body).toBe('BTC · Stale price · 65000')
  })

  it('formats decimal and tiny prices as plain numbers without grouping or exponents', () => {
    const payload = buildGroupedNotification(
      [
        event({ id: 'a', level: 101.5, price: 101.5 }),
        event({ id: 'b', symbol: 'DOGE', level: 0.0000001, price: 0.0000001 }),
      ],
      createTranslator(en),
    )

    expect(payload?.body.split('\n')).toEqual([
      'BTC · Target hit · 101.5',
      'DOGE · Target hit · 0.0000001',
    ])
  })

  it('localizes the title, item and more suffix in Persian', () => {
    setIntlContext({ locale: 'fa-IR-u-nu-latn', calendar: 'gregory' })
    const events = Array.from({ length: 6 }, (_, index) =>
      event({
        id: `event-${index}`,
        kind: 'stop',
        symbol: `S${index + 1}`,
        price: 60_000,
        level: 60_000,
      }),
    )

    const payload = buildGroupedNotification(events, createTranslator(fa))

    expect(payload?.title).toBe('هشدارهای ClyTrade')
    expect(payload?.body.split('\n')[0]).toBe('S1 · برخورد با حد ضرر · 60000')
    expect(payload?.body.split('\n')[5]).toBe('+1 مورد دیگر')
  })
})

describe('showNotification', () => {
  it('creates a granted web notification that focuses the window and opens Alerts', async () => {
    const fake = stubNotification('granted')
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined)
    window.location.hash = ''

    await expect(showNotification(PAYLOAD)).resolves.toEqual({ ok: true, channel: 'web' })

    expect(fake.instances).toHaveLength(1)
    const notification = fake.instances[0]
    expect(notification?.title).toBe(PAYLOAD.title)
    expect(notification?.options).toMatchObject({ body: PAYLOAD.body, tag: PAYLOAD.tag })

    notification?.onclick?.()

    expect(focus).toHaveBeenCalledOnce()
    expect(window.location.hash).toBe('#/alerts/overview')
    focus.mockRestore()
  })

  it('uses the service worker notification path on desktop browsers first', async () => {
    const fake = stubNotification('granted')
    const serviceWorkerShow = vi.fn(async () => undefined)
    stubServiceWorker({ showNotification: serviceWorkerShow })

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: true,
      channel: 'service-worker',
    })

    expect(serviceWorkerShow).toHaveBeenCalledWith(PAYLOAD.title, {
      body: PAYLOAD.body,
      tag: PAYLOAD.tag,
      data: { route: '/alerts/overview', url: '/alerts/overview' },
    })
    expect(fake.instances).toHaveLength(0)
  })

  it('falls back to the Notification constructor when the service worker fails', async () => {
    const fake = stubNotification('granted')
    stubServiceWorker({ showNotification: vi.fn(async () => Promise.reject(new Error('blocked'))) })

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: true,
      channel: 'web',
    })
    expect(fake.instances).toHaveLength(1)
  })

  it('reports unsupported on mobile web even when permission reads granted', async () => {
    stubMobileUserAgent()
    const fake = stubNotification('granted')

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: false,
      error: 'unsupported',
    })
    expect(fake.instances).toHaveLength(0)
  })

  it('reports unsupported on the web when the API is missing', async () => {
    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: false,
      error: 'unsupported',
    })
  })

  it('reports permission when web notifications are denied', async () => {
    const fake = stubNotification('denied')

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: false,
      error: 'permission',
    })
    expect(fake.instances).toHaveLength(0)
  })

  it('surface web notification failures and clears them after the TTL', async () => {
    vi.useFakeTimers()
    class ThrowingNotification {
      static permission = 'granted'

      constructor() {
        throw new Error('blocked')
      }
    }
    vi.stubGlobal('Notification', ThrowingNotification)

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: false,
      error: 'web',
    })
    expect(getNotificationFailure()).toBe('web')

    vi.advanceTimersByTime(NOTIFICATION_FAILURE_TTL_MS)
    expect(getNotificationFailure()).toBeNull()
  })

  it('sends through the Android alert bridge before the plugin', async () => {
    platform.current = 'android'
    const showAlertNotification = vi.fn(() => true)
    window.ClyTradeNative = { setDarkTheme: vi.fn(), showAlertNotification }

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: true,
      channel: 'android-bridge',
    })

    expect(showAlertNotification).toHaveBeenCalledWith(
      JSON.stringify({ ...PAYLOAD, route: '/alerts/overview' }),
    )
    expect(plugin.sendNotification).not.toHaveBeenCalled()
  })

  it('sends through the native plugin when permission is granted', async () => {
    platform.current = 'android'
    const fake = stubNotification('granted')

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: true,
      channel: 'native',
    })

    expect(fake.instances).toHaveLength(0)
    expect(plugin.isPermissionGranted).toHaveBeenCalledOnce()
    expect(plugin.sendNotification).toHaveBeenCalledWith({
      title: PAYLOAD.title,
      body: PAYLOAD.body,
      extra: { route: '/alerts/overview' },
    })
  })

  it('reports permission on native when permission is not granted', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValueOnce(false)

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: false,
      error: 'permission',
    })
    expect(plugin.sendNotification).not.toHaveBeenCalled()
  })

  it('surfaces native plugin errors', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockRejectedValueOnce(new Error('missing plugin'))

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: false,
      error: 'native',
    })
    expect(getNotificationFailure()).toBe('native')
  })

  it('sends Windows notifications through the native command and checks Windows settings first', async () => {
    platform.current = 'windows'
    core.invoke.mockImplementation(async (command) =>
      command === 'notification_permission_state' ? 'granted' : undefined,
    )

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: true,
      channel: 'native',
    })

    expect(core.invoke.mock.calls).toEqual([
      ['notification_permission_state'],
      [
        'show_foreground_notification',
        { title: PAYLOAD.title, body: PAYLOAD.body, route: '/alerts/overview' },
      ],
    ])
    expect(plugin.sendNotification).not.toHaveBeenCalled()
  })

  it('reports permission when Windows notifications are disabled', async () => {
    platform.current = 'windows'
    core.invoke.mockImplementation(async (command) =>
      command === 'notification_permission_state' ? 'denied' : undefined,
    )

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: false,
      error: 'permission',
    })
    expect(core.invoke).toHaveBeenCalledTimes(1)
    expect(plugin.sendNotification).not.toHaveBeenCalled()
  })

  it('surfaces Windows native delivery failures', async () => {
    platform.current = 'windows'
    core.invoke.mockImplementation(async (command) => {
      if (command === 'notification_permission_state') return 'granted'
      throw new Error('toast failed')
    })

    await expect(showNotification(PAYLOAD)).resolves.toEqual({
      ok: false,
      error: 'native',
    })
    expect(getNotificationFailure()).toBe('native')
    expect(plugin.sendNotification).not.toHaveBeenCalled()
  })
})
