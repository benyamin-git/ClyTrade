import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetInstallPromptCaptureForTests, useInstallPrompt } from './useInstallPrompt'

function installPromptEvent(
  prompt: () => Promise<void>,
  outcome: 'accepted' | 'dismissed' | 'pending' = 'accepted',
) {
  const event = new Event('beforeinstallprompt', { cancelable: true })
  Object.assign(event, {
    prompt,
    userChoice:
      outcome === 'pending'
        ? new Promise<{ outcome: 'accepted' | 'dismissed' }>(() => undefined)
        : Promise.resolve({ outcome }),
  })
  return event as Event & { prompt: () => Promise<void> }
}

const originalMatchMedia = window.matchMedia

beforeEach(() => {
  resetInstallPromptCaptureForTests()
  window.matchMedia = vi.fn(
    (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  )
})

afterEach(() => {
  window.matchMedia = originalMatchMedia
  vi.restoreAllMocks()
})

describe('useInstallPrompt', () => {
  it('captures a beforeinstallprompt event fired before the hook mounts', async () => {
    const prompt = vi.fn(async () => undefined)
    const event = installPromptEvent(prompt)
    act(() => {
      window.dispatchEvent(event)
    })
    const { result } = renderHook(() => useInstallPrompt())

    expect(event.defaultPrevented).toBe(true)
    expect(result.current.canInstall).toBe(true)

    await act(async () => {
      await result.current.promptInstall()
    })

    expect(prompt).toHaveBeenCalledOnce()
    expect(result.current.canInstall).toBe(false)
  })

  it('handles a rejected prompt gracefully without exposing a rejection', async () => {
    const prompt = vi.fn(async () => {
      throw new Error('blocked')
    })
    act(() => {
      window.dispatchEvent(installPromptEvent(prompt))
    })
    const { result } = renderHook(() => useInstallPrompt())

    await act(async () => {
      await expect(result.current.promptInstall()).resolves.toBeUndefined()
    })
    await waitFor(() => expect(result.current.canInstall).toBe(false))
  })

  it('tracks appinstalled events', () => {
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.installed).toBe(false)

    act(() => {
      window.dispatchEvent(new Event('appinstalled'))
    })

    expect(result.current.installed).toBe(true)
    expect(result.current.canInstall).toBe(false)
  })

  it('reports standalone launch as installed', () => {
    window.matchMedia = vi.fn(
      (query: string) =>
        ({
          matches: query === '(display-mode: standalone)',
          media: query,
          onchange: null,
          addListener: () => undefined,
          removeListener: () => undefined,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          dispatchEvent: () => false,
        }) as MediaQueryList,
    )
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.installed).toBe(true)
  })

  it('is a no-op when no install prompt is available', async () => {
    const { result } = renderHook(() => useInstallPrompt())

    await act(async () => {
      await expect(result.current.promptInstall()).resolves.toBeUndefined()
    })
    expect(result.current.canInstall).toBe(false)
  })
})
