import { useCallback, useEffect, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDataGeneration } from '@/data/coordinator'
import { getMarketUsage } from '@/data/repositories/settings.repo'
import { listAlerts } from '@/data/repositories/alerts.repo'
import { listTrades } from '@/data/repositories/trades.repo'
import { getMarketApiKey } from '@/data/repositories/settings.repo'
import type { Preferences } from '@/data/models/settings'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import {
  markBackgroundGenerationHandled,
  readHandledBackgroundGeneration,
} from '@/lib/backgroundGeneration'
import {
  isBackgroundPlatform,
  readNativeBackgroundStatus,
  readNativeEvents,
  ackNativeEvents,
  resetNativeBackgroundState,
  setNativeBackgroundMonitoring,
  writeNativeSnapshot,
} from '@/lib/native'
import { buildBackgroundSnapshot, parseBackgroundEvents } from '@/market/background'
import { importBackgroundEvents } from '@/market/backgroundImport'
import { mergeNativeMarketUsage } from '@/data/repositories/settings.repo'
import { buildAutoCloseNote, type AutoCloseNoteInput } from './autoCloseNote'

const SNAPSHOT_DEBOUNCE_MS = 500
const KINDS = ['target', 'stop', 'level', 'percent', 'gap', 'stale', 'conflict'] as const

let nativeImportInFlight: Promise<void> | null = null
let nativeImportPending = false
let nativeOperation: Promise<void> = Promise.resolve()
let latestPublish: ((overrides?: Partial<Preferences>) => Promise<boolean>) | null = null
let lastSyncError: string | null = null
const syncErrorListeners = new Set<() => void>()

function runNativeOperation<T>(operation: () => Promise<T>): Promise<T> {
  const result = nativeOperation.then(operation, operation)
  nativeOperation = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

function updateSyncError(next: string | null): void {
  if (lastSyncError === next) return
  lastSyncError = next
  for (const listener of syncErrorListeners) listener()
}

export function waitForNativeImport(): Promise<void> {
  return nativeImportInFlight ?? Promise.resolve()
}

export function flushBackgroundSnapshot(overrides?: Partial<Preferences>): Promise<boolean> {
  return latestPublish ? latestPublish(overrides) : Promise.resolve(false)
}

export function getBackgroundSyncError(): string | null {
  return lastSyncError
}

export function subscribeBackgroundSyncError(listener: () => void): () => void {
  syncErrorListeners.add(listener)
  return () => {
    syncErrorListeners.delete(listener)
  }
}

export function useBackgroundSync(): void {
  const { preferences, ready } = usePreferences()
  const { locale, t } = useI18n()
  const stored = useLiveQuery(
    async () => ({
      trades: await listTrades(),
      rules: await listAlerts(),
      apiKey: await getMarketApiKey(),
    }),
    [],
  )
  const generation = useLiveQuery(() => getDataGeneration(), [])
  const native = isBackgroundPlatform()
  const hasStored = stored !== undefined
  const tRef = useRef(t)
  const storedRef = useRef(stored)
  const prefsRef = useRef(preferences)
  const localeRef = useRef(locale)
  const generationRef = useRef(generation)
  const timerRef = useRef<number | null>(null)
  const previousGenerationRef = useRef<number | undefined>(undefined)
  const generationReadyRef = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    tRef.current = t
  }, [t])
  useEffect(() => {
    storedRef.current = stored
  }, [stored])
  useEffect(() => {
    prefsRef.current = preferences
  }, [preferences])
  useEffect(() => {
    localeRef.current = locale
  }, [locale])
  useEffect(() => {
    generationRef.current = generation
  }, [generation])

  useEffect(() => {
    if (!native || generation === undefined) return
    const previous = previousGenerationRef.current
    previousGenerationRef.current = generation
    if (previous !== undefined && previous !== generation) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
    const handled = readHandledBackgroundGeneration()
    if (handled === generation) {
      generationReadyRef.current = Promise.resolve()
      return
    }
    if (handled === undefined && generation === 1) {
      markBackgroundGenerationHandled(generation)
      generationReadyRef.current = Promise.resolve()
      return
    }
    generationReadyRef.current = runNativeOperation(async () => {
      try {
        await resetNativeBackgroundState({ preserveUsage: true })
        markBackgroundGenerationHandled(generation)
      } catch {
        return
      }
    })
  }, [native, generation])

  const note = useCallback(
    (input: AutoCloseNoteInput) => buildAutoCloseNote(tRef.current, input),
    [],
  )

  const importQueue = useCallback(async () => {
    if (!native) return
    if (nativeImportInFlight) {
      nativeImportPending = true
      return nativeImportInFlight
    }
    const importOnce = async () => {
      try {
        await generationReadyRef.current
        const generation = await getDataGeneration()
        const raw = await readNativeEvents()
        if (!raw.trim()) return
        const entries = JSON.parse(raw) as unknown
        const ids = Array.isArray(entries)
          ? entries.flatMap((entry) =>
              entry &&
              typeof entry === 'object' &&
              typeof (entry as { id?: unknown }).id === 'string'
                ? [(entry as { id: string }).id]
                : [],
            )
          : []
        const events = parseBackgroundEvents(raw)
        if (events.length > 0) {
          await importBackgroundEvents(events, Date.now(), note, generation)
        }
        if (ids.length > 0) await ackNativeEvents(ids)
        updateSyncError(null)
      } catch {
        updateSyncError('import-failed')
      }
    }
    const run = (async () => {
      try {
        do {
          nativeImportPending = false
          await importOnce()
        } while (nativeImportPending)
      } finally {
        nativeImportInFlight = null
      }
    })()
    nativeImportInFlight = run
    return run
  }, [native, note])

  const publishNow = useCallback(
    async (overrides?: Partial<Preferences>): Promise<boolean> => {
      if (!native || !ready) return true
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
      const data = storedRef.current
      if (!data) return false
      try {
        await generationReadyRef.current
        const generationValue = await getDataGeneration()
        const usage = await getMarketUsage(Date.now())
        const currentData = storedRef.current ?? data
        const snapshot = buildBackgroundSnapshot({
          now: Date.now(),
          generation: generationValue,
          locale: localeRef.current,
          preferences: overrides ? { ...prefsRef.current, ...overrides } : prefsRef.current,
          coingeckoKey: currentData.apiKey,
          usage,
          notification: {
            title: tRef.current('notifications.title'),
            fallbackTitle: tRef.current('notifications.fallbackTitle'),
            body: tRef.current('notifications.backgroundBody'),
            item: tRef.current('notifications.item'),
            itemNote: tRef.current('notifications.itemNote'),
            more: tRef.current('notifications.more'),
            kinds: Object.fromEntries(
              KINDS.map((kind) => [kind, tRef.current(`alerts.kinds.${kind}`)]),
            ) as Record<(typeof KINDS)[number], string>,
          },
          trades: currentData.trades,
          rules: currentData.rules,
        })
        const written = await runNativeOperation(async () => {
          if ((await getDataGeneration()) !== generationValue) return false
          const ok = await writeNativeSnapshot(JSON.stringify(snapshot))
          if (!ok) throw new Error('snapshot-write-failed')
          if ((await getDataGeneration()) !== generationValue) return false
          return true
        })
        if (!written) return false
        updateSyncError(null)
        return true
      } catch {
        updateSyncError('snapshot-failed')
        return false
      }
    },
    [native, ready],
  )

  useEffect(() => {
    latestPublish = publishNow
    return () => {
      if (latestPublish === publishNow) latestPublish = null
    }
  }, [publishNow])

  useEffect(() => {
    if (!native) return
    void importQueue()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void importQueue()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [native, importQueue])

  useEffect(() => {
    if (!native) return
    const syncStatus = async () => {
      const status = await readNativeBackgroundStatus()
      if (status) await mergeNativeMarketUsage(status, Date.now()).catch(() => undefined)
    }
    void syncStatus()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void syncStatus()
    }
    window.addEventListener('focus', syncStatus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('focus', syncStatus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [native])

  useEffect(() => {
    if (!native || !ready || !hasStored || generation === undefined) return
    let active = true
    const syncMonitoring = async () => {
      await generationReadyRef.current
      if (!active) return
      const enabled = prefsRef.current.backgroundMonitoring
      if (enabled) {
        const published = await publishNow()
        if (!published) {
          if (active) updateSyncError('snapshot-failed')
          return
        }
      }
      if (!active) return
      const ok = await Promise.resolve(setNativeBackgroundMonitoring(enabled))
      if (active && ok === false) updateSyncError('schedule-failed')
    }
    void syncMonitoring()
    return () => {
      active = false
    }
  }, [native, ready, preferences.backgroundMonitoring, hasStored, generation, publishNow])

  useEffect(() => {
    if (!native || !ready || !stored || generation === undefined) return
    const onHide = () => {
      if (document.visibilityState === 'hidden') void publishNow()
    }
    const onPageHide = () => void publishNow()
    window.addEventListener('pagehide', onPageHide)
    document.addEventListener('visibilitychange', onHide)
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      void publishNow()
    }, SNAPSHOT_DEBOUNCE_MS)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      document.removeEventListener('visibilitychange', onHide)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [native, ready, stored, preferences, locale, t, generation, publishNow])
}
