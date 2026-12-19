import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { AlertNotificationsCard } from './AlertNotificationsCard'
import { clearNotificationFailure, recordNotificationFailure } from '../logic/notifications'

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

function stubNotification(permission: NotificationPermission): void {
  FakeNotification.permission = permission
  FakeNotification.requestPermission = vi.fn(async () => 'granted' as NotificationPermission)
  vi.stubGlobal('Notification', FakeNotification)
}

function stubMobileUserAgent(): void {
  Object.defineProperty(navigator, 'userAgent', {
    value:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
    configurable: true,
  })
}

function renderCard() {
  return render(
    <I18nProvider preference="en">
      <AlertNotificationsCard />
    </I18nProvider>,
  )
}

const originalUserAgent = Object.getOwnPropertyDescriptor(navigator, 'userAgent')

beforeEach(() => {
  platform.current = 'web'
  plugin.isPermissionGranted.mockReset()
  plugin.isPermissionGranted.mockResolvedValue(true)
  plugin.requestPermission.mockReset()
  plugin.requestPermission.mockResolvedValue('granted')
  nativeApi.readWindowsNotificationPermission.mockReset()
  nativeApi.readWindowsNotificationPermission.mockResolvedValue('granted')
  clearNotificationFailure()
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearNotificationFailure()
  if (originalUserAgent) {
    Object.defineProperty(navigator, 'userAgent', originalUserAgent)
  } else {
    delete (navigator as unknown as Record<string, unknown>).userAgent
  }
})

describe('AlertNotificationsCard', () => {
  it('requests desktop web permission and shows the granted state', async () => {
    stubNotification('default')
    const user = userEvent.setup()
    renderCard()

    const button = screen.getByRole('button', { name: 'Enable notifications' })
    await user.click(button)

    expect(FakeNotification.requestPermission).toHaveBeenCalledOnce()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Allowed'))
    expect(screen.queryByRole('button', { name: 'Enable notifications' })).not.toBeInTheDocument()
    expect(screen.getByText(/Alerts also stay in Alerts activity/)).toBeInTheDocument()
  })

  it('hides OS notification actions on mobile web and explains the in-app inbox', () => {
    stubMobileUserAgent()
    stubNotification('granted')
    renderCard()

    expect(screen.getByRole('status')).toHaveTextContent('Not supported')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(
      screen.getByText(/System notifications are not available in mobile browsers/),
    ).toBeInTheDocument()
    expect(screen.getByText(/Alerts activity and review/)).toBeInTheDocument()
  })

  it('points denied Windows users to Windows Settings without browser-site guidance', async () => {
    platform.current = 'windows'
    nativeApi.readWindowsNotificationPermission.mockResolvedValue('denied')
    renderCard()

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Blocked'))
    expect(nativeApi.readWindowsNotificationPermission).toHaveBeenCalled()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/Windows Settings/)
    expect(alert).not.toHaveTextContent(/browser settings/i)
    expect(screen.queryByRole('button', { name: 'Enable notifications' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open settings' })).not.toBeInTheDocument()
  })

  it('shows Android permission status and foreground copy separately from background monitoring', async () => {
    platform.current = 'android'
    renderCard()

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Allowed'))
    expect(
      screen.getByText(/Background monitoring adds checks while the app is closed/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('surfaces a notification delivery failure with the in-app fallback', () => {
    act(() => recordNotificationFailure('web'))
    renderCard()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not show a system notification. Alerts still appear in Alerts activity.',
    )
  })

  it('surfaces a notification routing failure honestly', () => {
    act(() => recordNotificationFailure('routing'))
    renderCard()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Notification taps cannot open Alerts in this app. Alerts remain available in Alerts activity.',
    )
  })
})
