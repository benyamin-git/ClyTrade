import { useEffect, useRef } from 'react'

const GUARD_KEY = '__clytradeModalGuard'

interface SheetHistoryEntry {
  id: symbol
  onClose: () => void
}

const entries: SheetHistoryEntry[] = []
let guardActive = false
let ignoreNextPop = false
let popScheduled = false
let listening = false

function isGuardState(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as Record<string, unknown>)[GUARD_KEY] === true
  )
}

function pushGuard(): void {
  const current = window.history.state
  const base: Record<string, unknown> =
    typeof current === 'object' && current !== null ? (current as Record<string, unknown>) : {}
  const idx = typeof base.idx === 'number' ? base.idx + 1 : 0
  window.history.pushState({ ...base, idx, [GUARD_KEY]: true }, '')
  guardActive = true
}

function handlePopState(): void {
  if (ignoreNextPop) {
    ignoreNextPop = false
    guardActive = isGuardState(window.history.state)
    if (entries.length > 0 && !guardActive) pushGuard()
    return
  }
  if (isGuardState(window.history.state)) {
    guardActive = true
    return
  }
  guardActive = false
  if (entries.length === 0) return
  entries[entries.length - 1]?.onClose()
  if (entries.length > 0) pushGuard()
}

function listen(): void {
  if (listening) return
  listening = true
  window.addEventListener('popstate', handlePopState)
}

function schedulePopGuard(): void {
  if (popScheduled) return
  popScheduled = true
  queueMicrotask(() => {
    popScheduled = false
    if (entries.length > 0 || !guardActive) return
    guardActive = false
    ignoreNextPop = true
    window.history.back()
  })
}

export function useSheetBack(open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    const id = Symbol('sheet-history')
    entries.push({ id, onClose: () => onCloseRef.current() })
    if (entries.length === 1) {
      guardActive = isGuardState(window.history.state)
      if (!guardActive) pushGuard()
    }
    listen()
    return () => {
      const index = entries.findIndex((entry) => entry.id === id)
      if (index >= 0) entries.splice(index, 1)
      if (entries.length === 0) schedulePopGuard()
    }
  }, [open])
}
