import { act } from '@testing-library/react'
import { vi } from 'vitest'
import { db } from '@/data/db'
import { clearDatabaseBlockState } from '@/data/dbBlock'
import { resetCalculatorInputs } from '@/features/calculations/logic/calculatorInputs'
import { clearResetWarning } from '@/features/onboarding/resetWarning'
import { dismissSampleUndoNotice } from '@/features/onboarding/sampleNotice'
import { resetDateFormatterCache } from '@/lib/dates'
import { resetFormatCaches } from '@/lib/format'
import { resetIntlContext } from '@/lib/intl'
import { resetSymbolRefreshAccounting } from '@/market/symbolAccounting'
import { resetSymbolMappingStatus } from '@/market/symbolMappingStatus'

function defaultMatchMedia(query: string): MediaQueryList {
  return {
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  } as MediaQueryList
}

export async function resetTestState(): Promise<void> {
  vi.clearAllTimers()
  vi.useRealTimers()
  resetIntlContext()
  resetDateFormatterCache()
  resetFormatCaches()
  resetCalculatorInputs()
  clearResetWarning()
  dismissSampleUndoNotice()
  resetSymbolRefreshAccounting()
  resetSymbolMappingStatus()
  localStorage.clear()
  delete window.ClyTradeNative
  const root = document.documentElement
  delete root.dataset.theme
  delete root.dataset.accent
  delete root.dataset.font
  delete root.dataset.glass
  root.removeAttribute('lang')
  root.removeAttribute('dir')
  window.matchMedia = vi.fn(defaultMatchMedia)
  try {
    await db.delete()
  } catch {
    // database may not have been opened
  }
  try {
    await db.open()
  } catch {
    // next operation will surface schema errors
  }
  clearDatabaseBlockState()
}

export async function advanceTimersAndFlush(ms = 0): Promise<void> {
  await act(async () => {
    if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(ms)
    await Promise.resolve()
  })
}
