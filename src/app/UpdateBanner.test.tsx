import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'
import { I18nProvider } from '@/i18n/I18nProvider'
import { UpdateBanner } from './UpdateBanner'
import { PERIODIC_UPDATE_CHECK_MS } from './pwaUpdate'

const pwa = vi.hoisted(() => ({
  needRefresh: false,
  setNeedRefresh: vi.fn(),
  updateServiceWorker: vi.fn(),
  options: undefined as RegisterSWOptions | undefined,
}))

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (options: RegisterSWOptions = {}) => {
    pwa.options = options
    return {
      needRefresh: [pwa.needRefresh, pwa.setNeedRefresh],
      updateServiceWorker: pwa.updateServiceWorker,
    }
  },
}))

describe('UpdateBanner', () => {
  beforeEach(() => {
    pwa.needRefresh = false
    pwa.setNeedRefresh.mockClear()
    pwa.updateServiceWorker.mockClear()
    pwa.options = undefined
  })

  it('stays hidden while no update is waiting', () => {
    render(<UpdateBanner />, { wrapper: I18nProvider })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('announces the update and activates the waiting worker on Reload', async () => {
    const user = userEvent.setup()
    pwa.needRefresh = true
    render(<UpdateBanner />, { wrapper: I18nProvider })

    expect(screen.getByRole('status')).toHaveTextContent('New version available.')
    await user.click(screen.getByRole('button', { name: 'Reload' }))

    expect(pwa.updateServiceWorker).toHaveBeenCalledWith(true)
  })

  it('dismisses the notice without activating the update', async () => {
    const user = userEvent.setup()
    pwa.needRefresh = true
    render(<UpdateBanner />, { wrapper: I18nProvider })

    await user.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(pwa.setNeedRefresh).toHaveBeenCalledWith(false)
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled()
  })

  it('surfaces service worker registration failures and clears them on dismiss', async () => {
    const user = userEvent.setup()
    render(<UpdateBanner />, { wrapper: I18nProvider })

    act(() => {
      pwa.options?.onRegisterError?.(new Error('blocked'))
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not check for updates. Offline support may be unavailable until the app is reloaded.',
    )

    await user.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('starts periodic checks for the registered worker and stops them on unmount', async () => {
    vi.useFakeTimers()
    try {
      const update = vi.fn(async () => undefined)
      const { unmount } = render(<UpdateBanner />, { wrapper: I18nProvider })

      act(() => {
        pwa.options?.onRegisteredSW?.('/sw.js', { update } as unknown as ServiceWorkerRegistration)
      })

      await act(async () => {
        await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS)
      })
      expect(update).toHaveBeenCalledTimes(1)

      unmount()
      await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS * 2)
      expect(update).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
