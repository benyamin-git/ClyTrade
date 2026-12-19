import { useSyncExternalStore } from 'react'
import { useI18n } from '@/i18n/I18nContext'
import type { Translator } from '@/i18n/translate'
import { APP_PLATFORM } from '@/lib/version'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { cn } from '@/lib/cn'
import {
  clearNotificationFailure,
  getNotificationFailure,
  subscribeNotificationFailure,
} from '../logic/notifications'
import {
  useNotificationPermission,
  type NotificationPermissionState,
  type NotificationUnavailableReason,
} from '../logic/useNotificationPermission'

function permissionStatus(permission: NotificationPermissionState, t: Translator): string {
  if (permission === 'granted') return t('notifications.permission.granted')
  if (permission === 'denied') return t('notifications.permission.denied')
  if (permission === 'unsupported') return t('notifications.permission.unsupported')
  return t('notifications.permission.default')
}

function description(
  permission: NotificationPermissionState,
  reason: NotificationUnavailableReason | null,
  t: Translator,
): string {
  if (reason === 'mobile-web') return t('notifications.whileOpen.mobileInbox')
  if (permission === 'unsupported') return t('notifications.whileOpen.unsupported')
  if (APP_PLATFORM === 'windows') return t('notifications.whileOpen.windowsHint')
  if (APP_PLATFORM === 'android' || APP_PLATFORM === 'androideabi') {
    return t('notifications.whileOpen.androidHint')
  }
  if (APP_PLATFORM === 'ios') return t('notifications.whileOpen.iosHint')
  return t('notifications.whileOpen.desktopHint')
}

function blockedMessage(openSettings: (() => void) | null, t: Translator): string {
  if (APP_PLATFORM === 'windows') return t('notifications.permission.blockedWindows')
  if (APP_PLATFORM === 'web') return t('notifications.permission.blockedBrowser')
  if (openSettings) return t('notifications.permission.blockedSettings')
  return t('notifications.permission.blockedBrowser')
}

export interface AlertNotificationsContentProps {
  className?: string
  showTitle?: boolean
}

export function AlertNotificationsContent({
  className,
  showTitle = true,
}: AlertNotificationsContentProps) {
  const { t } = useI18n()
  const { permission, supported, reason, request, openSettings } = useNotificationPermission()
  const failure = useSyncExternalStore(subscribeNotificationFailure, getNotificationFailure)
  const mobileWeb = reason === 'mobile-web'
  const canRequest = supported && permission === 'default' && !mobileWeb
  const canOpenSettings = openSettings !== null && permission === 'denied'

  async function handleRequest() {
    clearNotificationFailure()
    await request()
  }

  return (
    <div data-testid="alert-notifications" className={cn('flex flex-col gap-2', className)}>
      {showTitle ? (
        <p className="type-label text-on-surface-variant">{t('notifications.whileOpen.title')}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-xs text-on-surface-variant">
          {t('notifications.permission.label')}
        </span>
        <span role="status" className="text-sm font-medium text-on-surface">
          {permissionStatus(permission, t)}
        </span>
        {canRequest ? (
          <Button size="sm" variant="outlined" onClick={() => void handleRequest()}>
            {t('notifications.permission.request')}
          </Button>
        ) : null}
        {canOpenSettings ? (
          <Button size="sm" variant="outlined" onClick={openSettings}>
            {t('notifications.permission.openSettings')}
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-on-surface-variant">{description(permission, reason, t)}</p>
      {permission === 'denied' && !mobileWeb ? (
        <p role="alert" className="text-xs text-error">
          {blockedMessage(openSettings, t)}
        </p>
      ) : null}
      {failure ? (
        <p role="alert" className="text-xs text-error">
          {t(
            failure === 'routing'
              ? 'notifications.permission.routingFailure'
              : 'notifications.permission.failure',
          )}
        </p>
      ) : null}
    </div>
  )
}

export function AlertNotificationsCard() {
  const { t } = useI18n()
  return (
    <Card
      title={t('notifications.whileOpen.title')}
      aria-label={t('notifications.whileOpen.title')}
      data-testid="alert-notifications-card"
    >
      <AlertNotificationsContent className="px-4 py-4" showTitle={false} />
    </Card>
  )
}
