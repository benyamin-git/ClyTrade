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
})
