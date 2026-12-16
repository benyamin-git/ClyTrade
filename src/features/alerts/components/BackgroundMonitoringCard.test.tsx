import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import { getPreferences, setPreferences } from '@/data/repositories/settings.repo'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { I18nProvider } from '@/i18n/I18nProvider'
import { BackgroundMonitoringCard } from './BackgroundMonitoringCard'

const platform = vi.hoisted(() => ({ current: 'android' as string }))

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
  background: vi.fn(() => true),
  flush: vi.fn<(overrides?: Record<string, unknown>) => Promise<boolean>>(async () => true),
  setMonitoring: vi.fn<(enabled: boolean) => Promise<boolean>>(async () => true),
  openNotificationSettings: vi.fn(),
}))

vi.mock('@/lib/native', () => ({
  isAndroid: () => platform.current === 'android' || platform.current === 'androideabi',
  isBackgroundPlatform: () => native.background(),
  setNativeBackgroundMonitoring: native.setMonitoring,
  openNotificationSettings: native.openNotificationSettings,
}))

vi.mock('../logic/useBackgroundSync', () => ({
  flushBackgroundSnapshot: native.flush,
  getBackgroundSyncError: () => null,
  subscribeBackgroundSyncError: () => () => undefined,
}))

const plugin = vi.hoisted(() => ({
  isPermissionGranted: vi.fn(async () => true),
  requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
}))

vi.mock('@tauri-apps/plugin-notification', () => plugin)

function renderCard() {
  return render(
    <SettingsProvider>
      <I18nProvider preference="en">
        <BackgroundMonitoringCard />
      </I18nProvider>
    </SettingsProvider>,
  )
}

beforeEach(async () => {
  platform.current = 'android'
  native.background.mockReset()
  native.background.mockReturnValue(true)
  native.flush.mockReset()
  native.flush.mockResolvedValue(true)
  native.setMonitoring.mockReset()
  native.setMonitoring.mockResolvedValue(true)
  native.openNotificationSettings.mockReset()
  plugin.isPermissionGranted.mockReset()
  plugin.isPermissionGranted.mockResolvedValue(true)
  plugin.requestPermission.mockReset()
  plugin.requestPermission.mockResolvedValue('granted')
  await setPreferences({ ...DEFAULT_PREFERENCES, backgroundMonitoring: false })
})

afterEach(() => {
  document.documentElement.dir = ''
  document.documentElement.lang = 'en'
})

describe('BackgroundMonitoringCard', () => {
  it('writes the snapshot before scheduling and persisting monitoring', async () => {
    const user = userEvent.setup()
    renderCard()
    const toggle = await screen.findByRole('switch', { name: 'Enable background monitoring' })
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalled())

    await user.click(toggle)

    await waitFor(async () => {
      expect((await getPreferences()).backgroundMonitoring).toBe(true)
    })
    expect(native.flush).toHaveBeenCalledWith({ backgroundMonitoring: true })
    expect(native.setMonitoring).toHaveBeenCalledWith(true)
    expect(native.flush.mock.invocationCallOrder[0]).toBeLessThan(
      native.setMonitoring.mock.invocationCallOrder[0] ?? 0,
    )
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))
  })

  it('keeps monitoring off and surfaces a snapshot failure', async () => {
    native.flush.mockResolvedValue(false)
    const user = userEvent.setup()
    renderCard()
    const toggle = await screen.findByRole('switch', { name: 'Enable background monitoring' })
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalled())

    await user.click(toggle)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not update background monitoring. Try again.',
    )
    expect(native.setMonitoring).not.toHaveBeenCalledWith(true)
    expect((await getPreferences()).backgroundMonitoring).toBe(false)
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'))
  })

  it('keeps monitoring off and surfaces a native scheduling failure', async () => {
    native.setMonitoring.mockResolvedValueOnce(false).mockResolvedValue(true)
    const user = userEvent.setup()
    renderCard()
    const toggle = await screen.findByRole('switch', { name: 'Enable background monitoring' })
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalled())

    await user.click(toggle)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not update background monitoring. Try again.',
    )
    expect((await getPreferences()).backgroundMonitoring).toBe(false)
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'))
  })

  it('disables monitoring with a false snapshot and native cancel', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, backgroundMonitoring: true })
    const user = userEvent.setup()
    renderCard()
    const toggle = await screen.findByRole('switch', { name: 'Enable background monitoring' })
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))

    await user.click(toggle)

    await waitFor(async () => {
      expect((await getPreferences()).backgroundMonitoring).toBe(false)
    })
    expect(native.flush).toHaveBeenCalledWith({ backgroundMonitoring: false })
    expect(native.setMonitoring).toHaveBeenLastCalledWith(false)
  })

  it('has no notification permission controls and explains browser unavailability', () => {
    platform.current = 'web'
    native.background.mockReturnValue(false)
    renderCard()

    const toggle = screen.getByRole('switch', { name: 'Enable background monitoring' })
    expect(toggle).toBeDisabled()
    expect(screen.getByText(/not available in the browser/i)).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Enable notifications' })).not.toBeInTheDocument()
  })

  it('points denied Windows users to Windows Settings on enable', async () => {
    platform.current = 'windows'
    plugin.isPermissionGranted.mockResolvedValue(false)
    plugin.requestPermission.mockResolvedValue('denied')
    const user = userEvent.setup()
    renderCard()
    const toggle = await screen.findByRole('switch', { name: 'Enable background monitoring' })
    await waitFor(() => expect(plugin.isPermissionGranted).toHaveBeenCalled())

    await user.click(toggle)

    expect(await screen.findByRole('alert')).toHaveTextContent(/Windows Settings/)
    expect((await getPreferences()).backgroundMonitoring).toBe(false)
  })
})
