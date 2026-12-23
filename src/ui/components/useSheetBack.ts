import { useEffect, useRef } from 'react'

const GUARD_KEY = '__clytradeModalGuard'
const GUARD_TOKEN_KEY = '__clytradeModalGuardToken'
const GUARD_ID_KEY = '__clytradeModalGuardId'
const GUARD_TOKEN = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

interface SheetHistoryEntry {
  id: symbol
  onClose: () => void
}

const entries: SheetHistoryEntry[] = []
let guardActive = false
let activeGuardId: string | null = null
let guardSequence = 0
let ignoreNextPop = false
let popScheduled = false
let listening = false

function guardIdOf(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) return null
  const record = state as Record<string, unknown>
  if (record[GUARD_KEY] !== true || record[GUARD_TOKEN_KEY] !== GUARD_TOKEN) return null
  const id = record[GUARD_ID_KEY]
  return typeof id === 'string' && id.length > 0 ? id : null
}

function isGuardState(state: unknown): boolean {
  return guardIdOf(state) !== null
}

function isCurrentGuardEntry(guardId: string | null): boolean {
  return guardId !== null && guardIdOf(window.history.state) === guardId
}

function pushGuard(): void {
  const current = window.history.state
  const base: Record<string, unknown> =
    typeof current === 'object' && current !== null ? (current as Record<string, unknown>) : {}
  const idx = typeof base.idx === 'number' ? base.idx + 1 : 0
  guardSequence += 1
  const guardId = `${GUARD_TOKEN}:${guardSequence}`
  window.history.pushState(
    {
      ...base,
      idx,
      [GUARD_KEY]: true,
      [GUARD_TOKEN_KEY]: GUARD_TOKEN,
      [GUARD_ID_KEY]: guardId,
    },
    '',
  )
  guardActive = true
  activeGuardId = guardId
}

function handlePopState(): void {
  if (ignoreNextPop) {
    ignoreNextPop = false
    guardActive = isGuardState(window.history.state)
    activeGuardId = guardIdOf(window.history.state)
    if (entries.length > 0 && !guardActive) pushGuard()
    return
  }
  const currentGuardId = guardIdOf(window.history.state)
  if (currentGuardId !== null) {
    guardActive = true
    activeGuardId = currentGuardId
    return
  }
  guardActive = false
  activeGuardId = null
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
    const guardId = activeGuardId
    guardActive = false
    activeGuardId = null
    if (!isCurrentGuardEntry(guardId)) return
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
      activeGuardId = guardIdOf(window.history.state)
      guardActive = activeGuardId !== null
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
