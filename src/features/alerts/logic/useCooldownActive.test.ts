import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCooldownActive } from './useCooldownActive'

const NOW = 1_700_000_000_000

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useCooldownActive', () => {
  it('does not tick or re-render when there is no cooldown', () => {
    let renders = 0
    const { result } = renderHook(() => {
      renders += 1
      return useCooldownActive(null)
    })
    const initialRenders = renders

    act(() => {
      vi.advanceTimersByTime(10_000)
    })

    expect(result.current).toBe(false)
    expect(renders).toBe(initialRenders)
  })

  it('does not start a timer for a cooldown already in the past', () => {
    let renders = 0
    const { result } = renderHook(() => {
      renders += 1
      return useCooldownActive(NOW - 1)
    })
    const initialRenders = renders

    act(() => {
      vi.advanceTimersByTime(10_000)
    })

    expect(result.current).toBe(false)
    expect(renders).toBe(initialRenders)
  })

  it('runs until the cooldown expires and then stops re-rendering', () => {
    const nextAllowedAt = NOW + 2_000
    let renders = 0
    const { result } = renderHook(() => {
      renders += 1
      return useCooldownActive(nextAllowedAt)
    })

    expect(result.current).toBe(true)
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(result.current).toBe(true)
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(result.current).toBe(false)
    const expiredRenders = renders

    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(renders).toBe(expiredRenders)
  })

  it('does not re-render every second during a long cooldown and still expires across the timer cap', () => {
    const day = 86_400_000
    const nextAllowedAt = NOW + 30 * day
    let renders = 0
    const { result } = renderHook(() => {
      renders += 1
      return useCooldownActive(nextAllowedAt)
    })
    const initialRenders = renders

    act(() => {
      vi.advanceTimersByTime(10 * 60_000)
    })
    expect(result.current).toBe(true)
    expect(renders).toBe(initialRenders)

    act(() => {
      vi.advanceTimersByTime(30 * day - 10 * 60_000 - 1)
    })
    expect(result.current).toBe(true)

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(result.current).toBe(false)
    const expiredRenders = renders

    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(renders).toBe(expiredRenders)
  })

  it('deactivates when nextAllowedAt moves to now or the past and re-arms for a later boundary', () => {
    const { result, rerender } = renderHook(
      ({ nextAllowedAt }: { nextAllowedAt: number | null }) => useCooldownActive(nextAllowedAt),
      { initialProps: { nextAllowedAt: NOW + 10_000 } },
    )
    expect(result.current).toBe(true)

    act(() => {
      vi.advanceTimersByTime(2_000)
    })
    expect(result.current).toBe(true)

    rerender({ nextAllowedAt: NOW + 2_000 })
    expect(result.current).toBe(false)

    rerender({ nextAllowedAt: NOW + 1_000 })
    expect(result.current).toBe(false)

    rerender({ nextAllowedAt: NOW + 5_000 })
    expect(result.current).toBe(true)
    act(() => {
      vi.advanceTimersByTime(2_000)
    })
    expect(result.current).toBe(true)
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(result.current).toBe(false)
  })
})
