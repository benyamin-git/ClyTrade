import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import {
  consumeNativePendingRoute,
  isBackgroundPlatform,
  NATIVE_NOTIFICATION_ROUTE_EVENT,
  openNotificationSettings,
  readNativeBackgroundStatus,
  readNativeEvents,
  readWindowsNotificationPermission,
  resetNativeBackgroundState,
  setNativeBackgroundMonitoring,
  showWindowsNotification,
  subscribeNativeNotificationRoute,
  writeNativeSnapshot,
} from './native'

const platform = vi.hoisted(() => ({ current: 'web' as string }))

vi.mock('@/lib/version', () => ({
  get APP_PLATFORM() {
    return platform.current
  },
}))

const tauri = vi.hoisted(() => ({
  invoke: vi.fn<(command: string, args?: Record<string, unknown>) => Promise<unknown>>(),
}))

vi.mock('@tauri-apps/api/core', () => ({
  invoke: tauri.invoke,
}))

interface FakeBridge {
  setDarkTheme: Mock<(dark: boolean) => void>
  setBackgroundMonitoring: Mock<(enabled: boolean) => void>
  writeBackgroundSnapshot: Mock<(json: string) => void>
  readBackgroundEvents: Mock<() => string>
  readBackgroundStatus: Mock<() => string>
  resetBackgroundState: Mock<(preserveUsage?: boolean) => void>
  consumePendingRoute: Mock<() => string>
  openNotificationSettings: Mock<() => void>
}

function installBridge(overrides: Partial<FakeBridge> = {}): FakeBridge {
  const bridge: FakeBridge = {
    setDarkTheme: vi.fn<(dark: boolean) => void>(),
    setBackgroundMonitoring: vi.fn<(enabled: boolean) => void>(),
    writeBackgroundSnapshot: vi.fn<(json: string) => void>(),
    readBackgroundEvents: vi.fn<() => string>(() => '[]'),
    readBackgroundStatus: vi.fn<() => string>(() => '{}'),
    resetBackgroundState: vi.fn<(preserveUsage?: boolean) => void>(),
    consumePendingRoute: vi.fn<() => string>(() => ''),
    openNotificationSettings: vi.fn<() => void>(),
    ...overrides,
  }
  window.ClyTradeNative = bridge
  return bridge
}

beforeEach(() => {
  platform.current = 'web'
  tauri.invoke.mockReset()
  tauri.invoke.mockResolvedValue(undefined)
  delete window.ClyTradeNative
})

afterEach(() => {
  delete window.ClyTradeNative
})

describe('background native bridge', () => {
  it('reports the platforms that support background monitoring', () => {
    expect(isBackgroundPlatform()).toBe(false)

    platform.current = 'windows'
    expect(isBackgroundPlatform()).toBe(true)

    platform.current = 'android'
    expect(isBackgroundPlatform()).toBe(true)

    platform.current = 'linux'
    expect(isBackgroundPlatform()).toBe(false)
  })

  it('is a no-op on the web', async () => {
    const bridge = installBridge()

    await writeNativeSnapshot('{"version":1}')
    expect(await readNativeEvents()).toBe('')
    setNativeBackgroundMonitoring(true)

    expect(tauri.invoke).not.toHaveBeenCalled()
    expect(bridge.setBackgroundMonitoring).not.toHaveBeenCalled()
    expect(bridge.writeBackgroundSnapshot).not.toHaveBeenCalled()
    expect(bridge.readBackgroundEvents).not.toHaveBeenCalled()
  })

  it('uses the Tauri commands on Windows', async () => {
    platform.current = 'windows'

    await writeNativeSnapshot('{"version":1}')
    tauri.invoke.mockResolvedValueOnce('{"events":[]}')
    expect(await readNativeEvents()).toBe('{"events":[]}')

    expect(tauri.invoke.mock.calls).toEqual([
      ['write_background_snapshot', { json: '{"version":1}' }],
      ['read_background_events'],
    ])
  })

  it('uses the Android bridge', async () => {
    platform.current = 'android'
    const bridge = installBridge({
      readBackgroundEvents: vi.fn(() => '{"events":[1]}'),
    })

    await writeNativeSnapshot('{"version":1}')
    expect(await readNativeEvents()).toBe('{"events":[1]}')

    expect(bridge.writeBackgroundSnapshot).toHaveBeenCalledWith('{"version":1}')
    expect(bridge.readBackgroundEvents).toHaveBeenCalledOnce()
    expect(tauri.invoke).not.toHaveBeenCalled()
  })

  it('treats the Android eabi platform as Android', async () => {
    platform.current = 'androideabi'
    const bridge = installBridge()

    await writeNativeSnapshot('{}')
    await readNativeEvents()

    expect(bridge.writeBackgroundSnapshot).toHaveBeenCalledWith('{}')
    expect(bridge.readBackgroundEvents).toHaveBeenCalledOnce()
  })

  it('does not throw when the Android bridge is missing', async () => {
    platform.current = 'android'

    await expect(writeNativeSnapshot('{}')).resolves.toBe(false)
    expect(await readNativeEvents()).toBe('')
    expect(() => setNativeBackgroundMonitoring(true)).not.toThrow()
  })

  it('schedules and cancels Android background work through the bridge', () => {
    platform.current = 'android'
    const bridge = installBridge()

    setNativeBackgroundMonitoring(true)
    expect(bridge.setBackgroundMonitoring).toHaveBeenCalledWith(true)

    setNativeBackgroundMonitoring(false)
    expect(bridge.setBackgroundMonitoring).toHaveBeenLastCalledWith(false)
    expect(bridge.setBackgroundMonitoring).toHaveBeenCalledTimes(2)
    expect(tauri.invoke).not.toHaveBeenCalled()
  })

  it('treats the Android eabi platform as Android when scheduling', () => {
    platform.current = 'androideabi'
    const bridge = installBridge()

    setNativeBackgroundMonitoring(true)

    expect(bridge.setBackgroundMonitoring).toHaveBeenCalledWith(true)
  })

  it('leaves Windows background scheduling to the snapshot preference', () => {
    platform.current = 'windows'
    const bridge = installBridge()

    setNativeBackgroundMonitoring(true)

    expect(bridge.setBackgroundMonitoring).not.toHaveBeenCalled()
    expect(tauri.invoke).not.toHaveBeenCalled()
  })

  it('resets background state while preserving usage only when requested', async () => {
    platform.current = 'windows'
    await resetNativeBackgroundState({ preserveUsage: true })
    await resetNativeBackgroundState()
    expect(tauri.invoke.mock.calls).toEqual([
      ['reset_background_state', { preserveUsage: true }],
      ['reset_background_state', { preserveUsage: false }],
    ])

    tauri.invoke.mockClear()
    platform.current = 'android'
    const bridge = installBridge()
    await resetNativeBackgroundState({ preserveUsage: true })
    await resetNativeBackgroundState({ preserveUsage: false })
    expect(bridge.resetBackgroundState.mock.calls).toEqual([[true], [false]])
    expect(tauri.invoke).not.toHaveBeenCalled()
  })

  it('consumes the pending route through the Android bridge', () => {
    platform.current = 'android'
    const bridge = installBridge({
      consumePendingRoute: vi.fn(() => '/alerts/overview'),
    })

    expect(consumeNativePendingRoute()).toBe('/alerts/overview')
    expect(bridge.consumePendingRoute).toHaveBeenCalledOnce()
  })

  it('treats the Android eabi platform as Android when consuming a route', () => {
    platform.current = 'androideabi'
    const bridge = installBridge({
      consumePendingRoute: vi.fn(() => '/alerts/overview'),
    })

    expect(consumeNativePendingRoute()).toBe('/alerts/overview')
    expect(bridge.consumePendingRoute).toHaveBeenCalledOnce()
  })

  it('returns null when Android has no pending route', () => {
    platform.current = 'android'
    const bridge = installBridge()

    expect(consumeNativePendingRoute()).toBeNull()
    expect(bridge.consumePendingRoute).toHaveBeenCalledOnce()
  })

  it('does not consume a route on the web or Windows', () => {
    const webBridge = installBridge()
    expect(consumeNativePendingRoute()).toBeNull()
    expect(webBridge.consumePendingRoute).not.toHaveBeenCalled()

    platform.current = 'windows'
    const windowsBridge = installBridge()
    expect(consumeNativePendingRoute()).toBeNull()
    expect(windowsBridge.consumePendingRoute).not.toHaveBeenCalled()
    expect(tauri.invoke).not.toHaveBeenCalled()
  })

  it('does not throw when the Android route bridge is missing', () => {
    platform.current = 'android'

    expect(consumeNativePendingRoute()).toBeNull()
  })

  it('opens the Android notification settings through the bridge', () => {
    platform.current = 'android'
    const bridge = installBridge()

    openNotificationSettings()

    expect(bridge.openNotificationSettings).toHaveBeenCalledOnce()
  })

  it('does not invoke removed iOS notification settings commands', () => {
    platform.current = 'ios'

    openNotificationSettings()

    expect(tauri.invoke).not.toHaveBeenCalled()
  })

  it('does not use the Android bridge off Android', () => {
    const webBridge = installBridge()
    openNotificationSettings()
    expect(webBridge.openNotificationSettings).not.toHaveBeenCalled()

    platform.current = 'windows'
    const windowsBridge = installBridge()
    openNotificationSettings()
    expect(windowsBridge.openNotificationSettings).not.toHaveBeenCalled()

    platform.current = 'ios'
    const iosBridge = installBridge()
    openNotificationSettings()
    expect(iosBridge.openNotificationSettings).not.toHaveBeenCalled()
  })

  it('does not throw when the Android settings bridge is missing', () => {
    platform.current = 'android'

    expect(() => openNotificationSettings()).not.toThrow()
  })

  it('reads the Windows notification setting through Tauri', async () => {
    platform.current = 'windows'
    tauri.invoke.mockResolvedValueOnce('denied')

    await expect(readWindowsNotificationPermission()).resolves.toBe('denied')
    expect(tauri.invoke).toHaveBeenCalledWith('notification_permission_state')

    tauri.invoke.mockResolvedValueOnce('granted')
    await expect(readWindowsNotificationPermission()).resolves.toBe('granted')
  })

  it('rejects an invalid Windows permission state', async () => {
    platform.current = 'windows'
    tauri.invoke.mockResolvedValueOnce('unknown')

    await expect(readWindowsNotificationPermission()).rejects.toThrow()
  })

  it('does not read Windows notification settings off Windows', async () => {
    platform.current = 'android'

    await expect(readWindowsNotificationPermission()).rejects.toThrow()
    expect(tauri.invoke).not.toHaveBeenCalled()
  })

  it('shows Windows foreground notifications through Tauri', async () => {
    platform.current = 'windows'

    await expect(
      showWindowsNotification('ClyTrade alerts', 'BTC hit target', '/alerts/overview'),
    ).resolves.toBeUndefined()
    expect(tauri.invoke).toHaveBeenCalledWith('show_foreground_notification', {
      title: 'ClyTrade alerts',
      body: 'BTC hit target',
      route: '/alerts/overview',
    })
  })

  it('does not show Windows notifications off Windows', async () => {
    platform.current = 'android'

    await expect(
      showWindowsNotification('ClyTrade alerts', 'BTC hit target', '/alerts/overview'),
    ).rejects.toThrow()
    expect(tauri.invoke).not.toHaveBeenCalled()
  })

  it('reads native background run and error status fields', async () => {
    platform.current = 'windows'
    tauri.invoke.mockResolvedValueOnce({
      month: '2026-01',
      coingeckoRequests: 3,
      limit: 10_000,
      lastRunAt: 1_700_000_000_000,
      lastRunOk: false,
      lastError: 'fetch-failed',
    })

    await expect(readNativeBackgroundStatus()).resolves.toEqual({
      month: '2026-01',
      coingeckoRequests: 3,
      limit: 10_000,
      lastRunAt: 1_700_000_000_000,
      lastRunOk: false,
      lastError: 'fetch-failed',
    })
    expect(tauri.invoke).toHaveBeenCalledWith('read_background_status')

    tauri.invoke.mockClear()
    platform.current = 'android'
    const bridge = installBridge({
      readBackgroundStatus: vi.fn(() =>
        JSON.stringify({
          month: '2026-01',
          coingeckoRequests: 4,
          limit: 10_000,
          lastRunAt: 1_700_000_000_000,
          lastRunOk: true,
          lastError: null,
        }),
      ),
    })
    await expect(readNativeBackgroundStatus()).resolves.toMatchObject({
      coingeckoRequests: 4,
      lastRunAt: 1_700_000_000_000,
      lastRunOk: true,
      lastError: null,
    })
    expect(bridge.readBackgroundStatus).toHaveBeenCalledOnce()
  })

  it('defaults missing native run status fields to null', async () => {
    platform.current = 'windows'
    tauri.invoke.mockResolvedValueOnce({ month: '2026-01', coingeckoRequests: 0, limit: 10_000 })

    await expect(readNativeBackgroundStatus()).resolves.toEqual({
      month: '2026-01',
      coingeckoRequests: 0,
      limit: 10_000,
      lastRunAt: null,
      lastRunOk: null,
      lastError: null,
    })
  })

  it('subscribes to immediate Android route events and unsubscribes', () => {
    platform.current = 'android'
    const listener = vi.fn<(route: string) => void>()

    const unsubscribe = subscribeNativeNotificationRoute(listener)
    window.dispatchEvent(
      new CustomEvent(NATIVE_NOTIFICATION_ROUTE_EVENT, { detail: '/alerts/overview' }),
    )
    expect(listener).toHaveBeenCalledWith('/alerts/overview')

    window.dispatchEvent(new CustomEvent(NATIVE_NOTIFICATION_ROUTE_EVENT, { detail: 42 }))
    window.dispatchEvent(new CustomEvent(NATIVE_NOTIFICATION_ROUTE_EVENT, { detail: '' }))
    expect(listener).toHaveBeenCalledTimes(1)

    unsubscribe()
    window.dispatchEvent(
      new CustomEvent(NATIVE_NOTIFICATION_ROUTE_EVENT, { detail: '/alerts/overview' }),
    )
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('does not subscribe to native route events off Android', () => {
    platform.current = 'windows'
    const listener = vi.fn<(route: string) => void>()

    const unsubscribe = subscribeNativeNotificationRoute(listener)
    window.dispatchEvent(
      new CustomEvent(NATIVE_NOTIFICATION_ROUTE_EVENT, { detail: '/alerts/overview' }),
    )
    expect(listener).not.toHaveBeenCalled()
    expect(() => unsubscribe()).not.toThrow()
  })
})
