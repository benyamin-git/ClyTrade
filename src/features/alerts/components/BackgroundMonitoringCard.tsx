import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import type { Translator } from '@/i18n/translate'
import { cn } from '@/lib/cn'
import { formatDateTime } from '@/lib/dates'
import {
  isBackgroundPlatform,
  readNativeBackgroundStatus,
  setNativeBackgroundMonitoring,
  type NativeBackgroundStatus,
} from '@/lib/native'
import { APP_PLATFORM } from '@/lib/version'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import {
  flushBackgroundSnapshot,
  getBackgroundSyncError,
  subscribeBackgroundSyncError,
} from '../logic/useBackgroundSync'
import { useNotificationPermission } from '../logic/useNotificationPermission'

function cadenceLabel(t: Translator): string {
  if (APP_PLATFORM === 'windows') return t('alerts.background.cadenceWindows')
  return t('alerts.background.cadenceAndroid')
}

function blockedMessage(openSettings: (() => void) | null, t: Translator): string {
  if (APP_PLATFORM === 'windows') return t('notifications.permission.blockedWindows')
  if (openSettings) return t('notifications.permission.blockedSettings')
  return t('alerts.background.permissionRequired')
}

export function BackgroundMonitoringCard() {
  const { preferences, updatePreferences } = usePreferences()
  const { t } = useI18n()
  const { permission, request, openSettings } = useNotificationPermission()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [runStatus, setRunStatus] = useState<NativeBackgroundStatus | null>(null)
  const syncError = useSyncExternalStore(
    subscribeBackgroundSyncError,
    getBackgroundSyncError,
    () => null,
  )
  const descriptionId = useId()
  const available = isBackgroundPlatform()
  const enabled = available && preferences.backgroundMonitoring
  const title = t('alerts.background.title')
  const unavailable =
    APP_PLATFORM === 'ios'
      ? t('alerts.background.unavailableIos')
      : t('alerts.background.unavailable')

  useEffect(() => {
    if (!available || !enabled) return
    let active = true
    const load = async () => {
      const next = await readNativeBackgroundStatus()
      if (active) setRunStatus((current) => (current === next ? current : next))
    }
    void load()
    const onFocus = () => void load()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void load()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      active = false
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [available, enabled])

  async function applyMonitoring(next: boolean) {
    setBusy(true)
    setError(null)
    const previous = preferences.backgroundMonitoring
    try {
      if (next && permission !== 'granted') {
        const granted = await request()
        if (!granted) {
          setError(blockedMessage(openSettings, t))
          return
        }
      }
      if (!(await flushBackgroundSnapshot({ backgroundMonitoring: next }))) {
        throw new Error('snapshot')
      }
      if ((await setNativeBackgroundMonitoring(next)) === false) {
        throw new Error('schedule')
      }
      await updatePreferences({ backgroundMonitoring: next })
    } catch {
      await flushBackgroundSnapshot({ backgroundMonitoring: previous }).catch(() => false)
      await setNativeBackgroundMonitoring(previous)
      await updatePreferences({ backgroundMonitoring: previous }).catch(() => undefined)
      setError(t('alerts.background.saveFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title={title} aria-label={title} data-testid="alerts-background" className="shrink-0">
      <div className="flex flex-col gap-2 px-4 py-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={t('alerts.background.toggle')}
            aria-describedby={descriptionId}
            disabled={!available || busy}
            onClick={() => void applyMonitoring(!enabled)}
            className="inline-flex h-control w-14 shrink-0 items-center justify-center rounded-app-full disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span
              aria-hidden="true"
              className={cn(
                'relative h-6 w-11 rounded-full border transition-colors',
                enabled
                  ? 'border-primary bg-primary'
                  : 'border-outline bg-surface-container-highest',
              )}
            >
              <span
                className={cn(
                  'absolute start-1 top-1/2 size-4 -translate-y-1/2 rounded-full transition-transform',
                  enabled ? 'translate-x-5 bg-on-primary rtl:-translate-x-5' : 'bg-outline',
                )}
              />
            </span>
          </button>
          <span className="text-sm font-medium text-on-surface">
            {t('alerts.background.toggle')}
          </span>
          <span className="rounded-app-xs border border-outline-variant glass-tint px-2 py-0.5 text-2xs font-medium text-on-surface-variant">
            {enabled ? t('alerts.background.on') : t('alerts.background.off')}
          </span>
        </div>
        <p id={descriptionId} className="text-xs text-on-surface-variant">
          {available ? `${t('alerts.background.extraNative')} ${cadenceLabel(t)}` : unavailable}
        </p>
        {available && enabled ? (
          <p
            data-testid="alerts-background-last-run"
            className={cn(
              'text-xs',
              runStatus?.lastRunOk === false ? 'text-error' : 'text-on-surface-variant',
            )}
          >
            {runStatus?.lastRunAt !== null && runStatus?.lastRunAt !== undefined
              ? t(
                  runStatus.lastRunOk === false
                    ? 'alerts.background.lastRunFailed'
                    : 'alerts.background.lastRun',
                  { time: formatDateTime(runStatus.lastRunAt) },
                )
              : t('alerts.background.lastRunNever')}
          </p>
        ) : null}
        {openSettings !== null && permission === 'denied' ? (
          <div>
            <Button size="sm" variant="outlined" onClick={openSettings}>
              {t('notifications.permission.openSettings')}
            </Button>
          </div>
        ) : null}
        {(error ?? (syncError !== null ? t('alerts.background.saveFailed') : null)) ? (
          <p role="alert" className="text-xs text-error">
            {error ?? t('alerts.background.saveFailed')}
          </p>
        ) : null}
      </div>
    </Card>
  )
}
