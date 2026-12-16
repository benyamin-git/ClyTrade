import { describe, expect, it, vi } from 'vitest'
import {
  completeOnboarding,
  isOnboardingComplete,
  ONBOARDING_DONE_KEY,
  resetOnboarding,
} from './state'

describe('onboarding completion state', () => {
  it('stores completion device-locally and resets it', () => {
    expect(isOnboardingComplete()).toBe(false)
    completeOnboarding()
    expect(isOnboardingComplete()).toBe(true)
    expect(localStorage.getItem(ONBOARDING_DONE_KEY)).toBe('1')
    resetOnboarding()
    expect(isOnboardingComplete()).toBe(false)
    expect(localStorage.getItem(ONBOARDING_DONE_KEY)).toBeNull()
  })

  it('accepts a seeded completed flag', () => {
    localStorage.setItem(ONBOARDING_DONE_KEY, 'true')
    expect(isOnboardingComplete()).toBe(true)
  })

  it('uses an in-memory fallback when storage is unavailable', () => {
    const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    completeOnboarding()
    expect(isOnboardingComplete()).toBe(true)
    resetOnboarding()
    getSpy.mockRestore()
    setSpy.mockRestore()
  })
})
