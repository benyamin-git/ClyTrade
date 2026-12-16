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
let latestPublish: ((overrides?: Partial<Preferences>) => Promise<boolean>) | null = null
let lastSyncError: string | null = null
const syncErrorListeners = new Set<() => void>()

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
  const tRef = useRef(t)
  const storedRef = useRef(stored)
  const prefsRef = useRef(preferences)
  const localeRef = useRef(locale)
  const generationRef = useRef(generation)
  const timerRef = useRef<number | null>(null)
  const previousGenerationRef = useRef<number | undefined>(undefined)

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

  const note = useCallback(
    (input: AutoCloseNoteInput) => buildAutoCloseNote(tRef.current, input),
    [],
  )

  const importQueue = useCallback(async () => {
    if (!native) return
    if (nativeImportInFlight) {
      await nativeImportInFlight
      return
    }
    const run = (async () => {
      try {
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
    })()
    nativeImportInFlight = run
    try {
      await run
    } finally {
      if (nativeImportInFlight === run) nativeImportInFlight = null
    }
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
        const generationValue = await getDataGeneration()
        const usage = await getMarketUsage(Date.now())
        const snapshot = buildBackgroundSnapshot({
          now: Date.now(),
          generation: generationValue,
          locale: localeRef.current,
          preferences: overrides ? { ...prefsRef.current, ...overrides } : prefsRef.current,
          coingeckoKey: data.apiKey,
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
          trades: data.trades,
          rules: data.rules,
        })
        if ((await getDataGeneration()) !== generationValue) return false
        const written = await writeNativeSnapshot(JSON.stringify(snapshot))
        if (!written) throw new Error('snapshot-write-failed')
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
    if (!native || !ready) return
    let active = true
    void (async () => {
      if (prefsRef.current.backgroundMonitoring) {
        const published = await publishNow()
        if (!published) {
          if (active) updateSyncError('snapshot-failed')
          return
        }
      }
      if (active) {
        void Promise.resolve(
          setNativeBackgroundMonitoring(prefsRef.current.backgroundMonitoring),
        ).then((ok) => {
          if (ok === false) updateSyncError('schedule-failed')
        })
      }
    })()
    return () => {
      active = false
    }
  }, [native, ready, preferences.backgroundMonitoring, publishNow])

  useEffect(() => {
    if (previousGenerationRef.current === undefined) {
      previousGenerationRef.current = generation
      return
    }
    if (generation === undefined || generation === previousGenerationRef.current) return
    previousGenerationRef.current = generation
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    void resetNativeBackgroundState().catch(() => undefined)
  }, [generation])

  useEffect(() => {
    if (!native || !ready || !stored) return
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
  }, [native, ready, stored, preferences, locale, t, publishNow])
}
