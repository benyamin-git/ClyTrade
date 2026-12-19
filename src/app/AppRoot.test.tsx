import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/theme/ThemeProvider'
import {
  clearNotificationFailure,
  getNotificationFailure,
} from '@/features/alerts/logic/notifications'
import { AppRoot } from './AppRoot'
import { router } from './router'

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

interface NotificationAction {
  title?: string
  extra?: Record<string, unknown>
  notification?: { extra?: Record<string, unknown> }
}

const notificationPlugin = vi.hoisted(() => ({
  onAction: vi.fn<
    (handler: (notification: NotificationAction) => void) => Promise<{ unregister: () => void }>
  >(async () => ({ unregister: vi.fn() })),
}))

vi.mock('@tauri-apps/plugin-notification', () => notificationPlugin)

const eventPlugin = vi.hoisted(() => ({
  handlers: new Map<string, (event: { payload: unknown }) => void>(),
  listen: vi.fn<
    (event: string, handler: (event: { payload: unknown }) => void) => Promise<() => void>
  >(async (event, handler) => {
    eventPlugin.handlers.set(event, handler)
    return () => eventPlugin.handlers.delete(event)
  }),
}))

vi.mock('@tauri-apps/api/event', () => ({ listen: eventPlugin.listen }))

const calls = vi.hoisted(() => ({
  background: 0,
  foreground: 0,
  autoPrice: 0,
  symbolMapping: 0,
  persistent: 0,
}))

const native = vi.hoisted(() => ({
  consumeNativePendingRoute: vi.fn<() => string | null>(() => null),
  subscribeNativeNotificationRoute: vi.fn<(listener: (route: string) => void) => () => void>(
    () => () => undefined,
  ),
}))

vi.mock('@/lib/native', () => native)

vi.mock('@/lib/storage', () => ({
  requestPersistentStorage: async () => {
    calls.persistent += 1
    return true
  },
}))

vi.mock('./router', async () => {
  const { createElement } = await import('react')
  const { createMemoryRouter } = await import('react-router')
  return {
    router: createMemoryRouter([
      { path: '/', element: createElement('div', null, 'route content') },
      { path: '*', element: createElement('div', null, 'route content') },
    ]),
  }
})

vi.mock('./UpdateBanner', () => ({
  UpdateBanner: () => <div data-testid="update-banner" />,
}))

vi.mock('@/features/settings/SettingsContext', async () => {
  const { DEFAULT_PREFERENCES } = await import('@/data/models/settings')
  return {
    usePreferences: () => ({
      preferences: DEFAULT_PREFERENCES,
      setPreferences: () => undefined,
      updatePreferences: () => undefined,
      ready: true,
      error: null,
    }),
  }
})

vi.mock('@/features/alerts/logic/useBackgroundSync', async () => {
  const { useI18n } = await import('@/i18n/I18nContext')
  return {
    useBackgroundSync: () => {
      useI18n()
      calls.background += 1
    },
  }
})

vi.mock('@/features/alerts/logic/useForegroundAlerts', async () => {
  const { useI18n } = await import('@/i18n/I18nContext')
  return {
    useForegroundAlerts: () => {
      useI18n()
      calls.foreground += 1
    },
  }
})

vi.mock('@/features/portfolio/logic/useAutoPriceSync', () => ({
  useAutoPriceSync: () => {
    calls.autoPrice += 1
  },
}))

vi.mock('@/market/useSymbolMappingSync', () => ({
  useSymbolMappingSync: () => {
    calls.symbolMapping += 1
  },
}))

const navigate = vi.spyOn(router, 'navigate')

beforeEach(() => {
  platform.current = 'web'
  localStorage.setItem('clytrade.onboarding.v1', '1')
  calls.background = 0
  calls.foreground = 0
  calls.autoPrice = 0
  calls.symbolMapping = 0
  calls.persistent = 0
  native.consumeNativePendingRoute.mockReset()
  native.consumeNativePendingRoute.mockReturnValue(null)
  native.subscribeNativeNotificationRoute.mockReset()
  native.subscribeNativeNotificationRoute.mockImplementation(() => () => undefined)
  notificationPlugin.onAction.mockReset()
  notificationPlugin.onAction.mockImplementation(async () => ({ unregister: vi.fn() }))
  eventPlugin.handlers.clear()
  eventPlugin.listen.mockReset()
  eventPlugin.listen.mockImplementation(async (event, handler) => {
    eventPlugin.handlers.set(event, handler)
    return () => eventPlugin.handlers.delete(event)
  })
  navigate.mockClear()
  clearNotificationFailure()
})

afterEach(() => {
  document.documentElement.dir = ''
  document.documentElement.lang = 'en'
  clearNotificationFailure()
})

describe('AppRoot', () => {
  it('mounts the background and foreground alert hooks inside the i18n provider', async () => {
    render(<AppRoot />)

    await waitFor(() => expect(calls.background).toBe(1))
    expect(calls.foreground).toBe(1)
    expect(calls.autoPrice).toBe(1)
    expect(calls.symbolMapping).toBe(1)
    expect(calls.persistent).toBe(1)
    expect(screen.getByTestId('update-banner')).toBeInTheDocument()
  })

  it('opens Alerts when a native notification action carries the route', async () => {
    platform.current = 'android'
    render(<AppRoot />)

    await waitFor(() => expect(notificationPlugin.onAction).toHaveBeenCalledOnce())
    const handler = notificationPlugin.onAction.mock.calls[0]?.[0]
    if (!handler) throw new Error('missing action handler')
    await act(async () => {
      handler({ title: 'ClyTrade alerts', extra: { route: '/alerts/overview' } })
    })

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/alerts/overview'))
  })

  it('opens Alerts when a nested notification payload carries the route', async () => {
    platform.current = 'windows'
    render(<AppRoot />)

    await waitFor(() => expect(notificationPlugin.onAction).toHaveBeenCalledOnce())
    const handler = notificationPlugin.onAction.mock.calls[0]?.[0]
    if (!handler) throw new Error('missing action handler')
    await act(async () => {
      handler({ notification: { extra: { route: '/alerts/overview' } } })
    })

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/alerts/overview'))
  })

  it('opens Alerts when a Windows toast route event arrives', async () => {
    platform.current = 'windows'
    render(<AppRoot />)

    await waitFor(() => expect(eventPlugin.handlers.has('notification-route')).toBe(true))
    await act(async () => {
      eventPlugin.handlers.get('notification-route')?.({ payload: '/alerts/overview' })
    })

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/alerts/overview'))
  })

  it('ignores notification routes outside the allowlist', async () => {
    platform.current = 'android'
    render(<AppRoot />)

    await waitFor(() => expect(notificationPlugin.onAction).toHaveBeenCalledOnce())
    const handler = notificationPlugin.onAction.mock.calls[0]?.[0]
    if (!handler) throw new Error('missing action handler')
    await act(async () => {
      handler({ extra: { route: '/settings' } })
    })

    expect(navigate).not.toHaveBeenCalled()
  })

  it('opens Alerts when the native shell has a pending route', async () => {
    native.consumeNativePendingRoute.mockReturnValueOnce('/alerts/overview')

    render(<AppRoot />)

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/alerts/overview'))
  })

  it('stays on the current route when nothing is pending', async () => {
    render(<AppRoot />)

    await waitFor(() => expect(calls.background).toBe(1))
    expect(native.consumeNativePendingRoute).toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('shows first-run onboarding and navigates to Calculations after skip', async () => {
    localStorage.removeItem('clytrade.onboarding.v1')
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <AppRoot />
      </ThemeProvider>,
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('update-banner')).toBeInTheDocument()
    expect(calls.background).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Skip setup' }))

    await waitFor(() => expect(calls.background).toBe(1))
    expect(navigate).toHaveBeenCalledWith('/calculations/overview', { replace: true })
  })

  it('consumes a route that arrives while the app is already visible', async () => {
    render(<AppRoot />)
    await waitFor(() => expect(calls.background).toBe(1))

    native.consumeNativePendingRoute.mockReturnValueOnce('/alerts/overview')
    document.dispatchEvent(new Event('visibilitychange'))

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/alerts/overview'))
  })

  it('opens Alerts immediately when Android emits a foreground route event', async () => {
    platform.current = 'android'
    render(<AppRoot />)
    await waitFor(() => expect(native.subscribeNativeNotificationRoute).toHaveBeenCalledOnce())
    const listener = native.subscribeNativeNotificationRoute.mock.calls[0]?.[0]
    if (!listener) throw new Error('missing route listener')

    await act(async () => {
      listener('/alerts/overview')
    })

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/alerts/overview'))
    expect(native.consumeNativePendingRoute).toHaveBeenCalledTimes(2)
  })

  it('surfaces a notification action listener failure', async () => {
    platform.current = 'android'
    notificationPlugin.onAction.mockRejectedValueOnce(new Error('unsupported'))

    render(<AppRoot />)

    await waitFor(() => expect(getNotificationFailure()).toBe('routing'))
  })

  it('surfaces a notification route event listener failure', async () => {
    platform.current = 'windows'
    eventPlugin.listen.mockImplementation(async (event, handler) => {
      if (event === 'notification-route') throw new Error('unsupported')
      eventPlugin.handlers.set(event, handler)
      return () => eventPlugin.handlers.delete(event)
    })

    render(<AppRoot />)

    await waitFor(() => expect(getNotificationFailure()).toBe('routing'))
  })
})
