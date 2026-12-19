import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useNotificationPermission } from './useNotificationPermission'

const platform = vi.hoisted(() => ({ current: 'web' as string }))

vi.mock('@/lib/version', () => ({
  get APP_PLATFORM() {
    return platform.current
  },
}))

const plugin = vi.hoisted(() => ({
  isPermissionGranted: vi.fn(async () => true),
  requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
}))

vi.mock('@tauri-apps/plugin-notification', () => plugin)

const nativeApi = vi.hoisted(() => ({
  readWindowsNotificationPermission: vi.fn<() => Promise<'granted' | 'denied'>>(
    async () => 'granted',
  ),
}))

vi.mock('@/lib/native', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/native')>()
  return {
    ...actual,
    readWindowsNotificationPermission: nativeApi.readWindowsNotificationPermission,
  }
})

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
  vi.unstubAllGlobals()
})

beforeEach(() => {
  platform.current = 'web'
  plugin.isPermissionGranted.mockReset()
  plugin.isPermissionGranted.mockResolvedValue(true)
  plugin.requestPermission.mockReset()
  plugin.requestPermission.mockResolvedValue('granted')
  nativeApi.readWindowsNotificationPermission.mockReset()
  nativeApi.readWindowsNotificationPermission.mockResolvedValue('granted')
  FakeNotification.permission = 'default'
  FakeNotification.requestPermission = vi.fn(async () => 'granted' as NotificationPermission)
})

describe('useNotificationPermission on the web', () => {
  it('reports unsupported when the API is missing', () => {
    const { result } = renderHook(() => useNotificationPermission())

    expect(result.current.permission).toBe('unsupported')
  })

  it('reports mobile web as unsupported with an honest reason and never prompts', async () => {
    Object.defineProperty(navigator, 'userAgent', {
      value:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
      configurable: true,
    })
    try {
      const fake = stubNotification('default')
      const { result } = renderHook(() => useNotificationPermission())

      expect(result.current.permission).toBe('unsupported')
      expect(result.current.supported).toBe(false)
      expect(result.current.reason).toBe('mobile-web')
      await act(async () => {
        await expect(result.current.request()).resolves.toBe(false)
      })
      expect(fake.requestPermission).not.toHaveBeenCalled()
    } finally {
      delete (navigator as unknown as Record<string, unknown>).userAgent
    }
  })

  it('reports desktop support and reads the permission reason', () => {
    stubNotification('granted')
    const { result } = renderHook(() => useNotificationPermission())

    expect(result.current.supported).toBe(true)
    expect(result.current.reason).toBeNull()
  })

  it('reads the default state without prompting', () => {
    const fake = stubNotification('default')
    const { result } = renderHook(() => useNotificationPermission())

    expect(result.current.permission).toBe('default')
    expect(fake.requestPermission).not.toHaveBeenCalled()
  })

  it('reads the granted and denied states', () => {
    stubNotification('granted')
    const granted = renderHook(() => useNotificationPermission())
    expect(granted.result.current.permission).toBe('granted')

    stubNotification('denied')
    const denied = renderHook(() => useNotificationPermission())
    expect(denied.result.current.permission).toBe('denied')
  })

  it('requests permission and updates the state', async () => {
    const fake = stubNotification('default')
    const { result } = renderHook(() => useNotificationPermission())

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(true)
    })

    expect(fake.requestPermission).toHaveBeenCalledOnce()
    expect(result.current.permission).toBe('granted')
  })

  it('returns false when the request is denied', async () => {
    const fake = stubNotification('default')
    fake.requestPermission.mockResolvedValueOnce('denied')
    const { result } = renderHook(() => useNotificationPermission())

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(false)
    })

    expect(result.current.permission).toBe('denied')
  })

  it('returns false and reports unsupported when the API disappears', async () => {
    stubNotification('default')
    const { result } = renderHook(() => useNotificationPermission())
    vi.stubGlobal('Notification', undefined)

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(false)
    })

    expect(result.current.permission).toBe('unsupported')
  })

  it('rechecks the permission when the page becomes visible', async () => {
    stubNotification('denied')
    const { result } = renderHook(() => useNotificationPermission())
    expect(result.current.permission).toBe('denied')

    FakeNotification.permission = 'granted'
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(result.current.permission).toBe('granted')
  })

  it('does not expose the native settings action', () => {
    stubNotification('denied')
    const { result } = renderHook(() => useNotificationPermission())

    expect(result.current.openSettings).toBeNull()
  })
})

describe('useNotificationPermission on native', () => {
  it('reads a granted plugin permission without prompting', async () => {
    platform.current = 'android'
    const { result } = renderHook(() => useNotificationPermission())

    await waitFor(() => expect(result.current.permission).toBe('granted'))
    expect(plugin.isPermissionGranted).toHaveBeenCalledOnce()
    expect(plugin.requestPermission).not.toHaveBeenCalled()
  })

  it('starts at default when the plugin permission is not granted', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValueOnce(false)
    const { result } = renderHook(() => useNotificationPermission())

    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalledOnce())
    expect(result.current.permission).toBe('default')
    expect(plugin.requestPermission).not.toHaveBeenCalled()
  })

  it('does not prompt when the plugin permission is already granted', async () => {
    platform.current = 'android'
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(result.current.permission).toBe('granted'))

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(true)
    })

    expect(plugin.requestPermission).not.toHaveBeenCalled()
  })

  it('rechecks the plugin before prompting when the state is stale', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValueOnce(false)
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(result.current.permission).toBe('default'))

    plugin.isPermissionGranted.mockResolvedValue(true)
    await act(async () => {
      await expect(result.current.request()).resolves.toBe(true)
    })

    expect(plugin.requestPermission).not.toHaveBeenCalled()
    expect(result.current.permission).toBe('granted')
  })

  it('requests permission through the plugin', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValue(false)
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalledOnce())

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(true)
    })

    expect(plugin.requestPermission).toHaveBeenCalledOnce()
    expect(result.current.permission).toBe('granted')
  })

  it('reports a denied plugin request', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValue(false)
    plugin.requestPermission.mockResolvedValueOnce('denied')
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalledOnce())

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(false)
    })

    expect(result.current.permission).toBe('denied')
  })

  it('normalizes an unexpected plugin result to default', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValue(false)
    plugin.requestPermission.mockResolvedValueOnce('prompt' as NotificationPermission)
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalledOnce())

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(false)
    })

    expect(result.current.permission).toBe('default')
  })

  it('reports unsupported when the plugin is unavailable', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockRejectedValueOnce(new Error('missing plugin'))
    const { result } = renderHook(() => useNotificationPermission())

    await waitFor(() => expect(result.current.permission).toBe('unsupported'))
  })

  it('returns false when the plugin request fails', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValue(false)
    plugin.requestPermission.mockRejectedValueOnce(new Error('missing plugin'))
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalledOnce())

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(false)
    })

    expect(result.current.permission).toBe('unsupported')
  })

  it('exposes the settings action on Android and iOS', () => {
    platform.current = 'android'
    const android = renderHook(() => useNotificationPermission())
    expect(android.result.current.openSettings).not.toBeNull()

    platform.current = 'ios'
    const ios = renderHook(() => useNotificationPermission())
    expect(ios.result.current.openSettings).not.toBeNull()

    platform.current = 'windows'
    const windows = renderHook(() => useNotificationPermission())
    expect(windows.result.current.openSettings).toBeNull()
  })

  it('rechecks the native permission when the app becomes visible', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValueOnce(false)
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(result.current.permission).toBe('default'))

    plugin.isPermissionGranted.mockResolvedValue(true)
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    await waitFor(() => expect(result.current.permission).toBe('granted'))
  })

  it('keeps the denied state when a refresh still reports no permission', async () => {
    platform.current = 'android'
    plugin.isPermissionGranted.mockResolvedValue(false)
    plugin.requestPermission.mockResolvedValueOnce('denied')
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalledOnce())

    await act(async () => {
      await result.current.request()
    })
    expect(result.current.permission).toBe('denied')

    plugin.isPermissionGranted.mockResolvedValue(false)
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalledTimes(3))
    expect(result.current.permission).toBe('denied')
  })

  it('reads the Windows notification setting instead of the always-granted plugin', async () => {
    platform.current = 'windows'
    nativeApi.readWindowsNotificationPermission.mockResolvedValue('denied')
    const { result } = renderHook(() => useNotificationPermission())

    await waitFor(() => expect(result.current.permission).toBe('denied'))
    expect(nativeApi.readWindowsNotificationPermission).toHaveBeenCalledOnce()
    expect(plugin.isPermissionGranted).not.toHaveBeenCalled()
  })

  it('rechecks Windows settings on request instead of prompting through the plugin', async () => {
    platform.current = 'windows'
    nativeApi.readWindowsNotificationPermission.mockResolvedValue('denied')
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(result.current.permission).toBe('denied'))

    await act(async () => {
      await expect(result.current.request()).resolves.toBe(false)
    })

    expect(nativeApi.readWindowsNotificationPermission).toHaveBeenCalledTimes(2)
    expect(plugin.requestPermission).not.toHaveBeenCalled()
    expect(result.current.permission).toBe('denied')
  })

  it('recovers when Windows notifications are enabled again', async () => {
    platform.current = 'windows'
    nativeApi.readWindowsNotificationPermission.mockResolvedValue('denied')
    const { result } = renderHook(() => useNotificationPermission())
    await waitFor(() => expect(result.current.permission).toBe('denied'))

    nativeApi.readWindowsNotificationPermission.mockResolvedValue('granted')
    await act(async () => {
      await expect(result.current.request()).resolves.toBe(true)
    })

    expect(result.current.permission).toBe('granted')
    expect(plugin.requestPermission).not.toHaveBeenCalled()
  })

  it('reports unsupported when the Windows permission check fails', async () => {
    platform.current = 'windows'
    nativeApi.readWindowsNotificationPermission.mockRejectedValueOnce(new Error('missing command'))
    const { result } = renderHook(() => useNotificationPermission())

    await waitFor(() => expect(result.current.permission).toBe('unsupported'))
    expect(result.current.reason).toBe('native-plugin')
  })
})
