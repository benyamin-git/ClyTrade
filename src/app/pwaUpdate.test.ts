import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PERIODIC_UPDATE_CHECK_MS,
  VISIBILITY_UPDATE_CHECK_INTERVAL_MS,
  startPwaUpdateChecks,
} from './pwaUpdate'

const NOW = 1_700_000_000_000

function mockVisibility(state: DocumentVisibilityState) {
  return vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('startPwaUpdateChecks', () => {
  it('checks periodically and stops after cleanup', async () => {
    const update = vi.fn(async () => undefined)
    const stop = startPwaUpdateChecks({ update })

    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS - 1)
    expect(update).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(update).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS)
    expect(update).toHaveBeenCalledTimes(2)

    stop()
    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS * 2)
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('checks on return to visibility at most once per bounded interval', async () => {
    const visibility = mockVisibility('hidden')
    const update = vi.fn(async () => undefined)
    const stop = startPwaUpdateChecks({ update })

    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(update).not.toHaveBeenCalled()

    visibility.mockReturnValue('visible')
    await vi.advanceTimersByTimeAsync(VISIBILITY_UPDATE_CHECK_INTERVAL_MS)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(update).toHaveBeenCalledTimes(1)

    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(VISIBILITY_UPDATE_CHECK_INTERVAL_MS - 1)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(update).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(update).toHaveBeenCalledTimes(2)

    stop()
    await vi.advanceTimersByTimeAsync(VISIBILITY_UPDATE_CHECK_INTERVAL_MS)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('skips offline checks and prevents overlapping updates', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const update = vi.fn<() => Promise<void>>(async () => undefined)
    const stop = startPwaUpdateChecks({ update })

    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS)
    expect(update).not.toHaveBeenCalled()

    online.mockReturnValue(true)
    let resolveUpdate: (() => void) | undefined
    const pending = new Promise<void>((resolve) => {
      resolveUpdate = resolve
    })
    update.mockImplementation(() => pending)
    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS)
    expect(update).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS)
    expect(update).toHaveBeenCalledTimes(1)

    resolveUpdate?.()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS)
    expect(update).toHaveBeenCalledTimes(2)

    stop()
  })

  it('ignores update rejections and allows later checks', async () => {
    const update = vi.fn(async () => {
      throw new Error('network down')
    })
    const stop = startPwaUpdateChecks({ update })

    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS)
    expect(update).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(PERIODIC_UPDATE_CHECK_MS)
    expect(update).toHaveBeenCalledTimes(2)

    stop()
  })
})
