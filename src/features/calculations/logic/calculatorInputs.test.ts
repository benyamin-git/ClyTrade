import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  applyCalculatorDefaults,
  resetCalculatorInputs,
  setCalculatorInput,
  useCalculatorInputs,
} from './calculatorInputs'

const defaults = { feePercent: 0.05, maintenanceMarginPercent: 0.5 }

describe('calculatorInputs defaults', () => {
  afterEach(() => resetCalculatorInputs())

  it('applies fee and maintenance defaults after editing another field first', () => {
    const { result } = renderHook(() => useCalculatorInputs())

    act(() => setCalculatorInput('entryPrice', 100))
    act(() => applyCalculatorDefaults(defaults))

    expect(result.current.entryPrice).toBe(100)
    expect(result.current.feePercent).toBe(0.05)
    expect(result.current.maintenanceMarginPercent).toBe(0.5)
  })

  it('updates untouched defaults later without overwriting a touched field', () => {
    const { result } = renderHook(() => useCalculatorInputs())

    act(() => applyCalculatorDefaults(defaults))
    act(() => setCalculatorInput('feePercent', 0.2))
    act(() => applyCalculatorDefaults({ feePercent: 0.1, maintenanceMarginPercent: 1 }))

    expect(result.current.feePercent).toBe(0.2)
    expect(result.current.maintenanceMarginPercent).toBe(1)
  })

  it('only notifies when a default value changes', () => {
    let renders = 0
    renderHook(() => {
      renders += 1
      return useCalculatorInputs()
    })

    act(() => applyCalculatorDefaults(defaults))
    expect(renders).toBe(2)
    act(() => applyCalculatorDefaults(defaults))
    expect(renders).toBe(2)
  })

  it('restores current defaults and updates again after Clear', () => {
    const { result } = renderHook(() => useCalculatorInputs())

    act(() => setCalculatorInput('feePercent', 0.3))
    act(() => setCalculatorInput('maintenanceMarginPercent', 0.2))
    act(() => applyCalculatorDefaults(defaults))
    expect(result.current.feePercent).toBe(0.3)
    expect(result.current.maintenanceMarginPercent).toBe(0.2)

    act(() => resetCalculatorInputs(defaults))
    expect(result.current.feePercent).toBe(0.05)
    expect(result.current.maintenanceMarginPercent).toBe(0.5)

    act(() => applyCalculatorDefaults({ feePercent: 0.07, maintenanceMarginPercent: 0.6 }))
    expect(result.current.feePercent).toBe(0.07)
    expect(result.current.maintenanceMarginPercent).toBe(0.6)
  })
})
