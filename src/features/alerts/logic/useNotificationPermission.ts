import { useCallback, useEffect, useRef, useState } from 'react'
import {
  isAndroid,
  openNotificationSettings,
  readWindowsNotificationPermission,
} from '@/lib/native'
import { APP_PLATFORM } from '@/lib/version'
import { isDesktopWebNotificationsSupported, isMobileWeb } from './notifications'

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported'
export type NotificationUnavailableReason = 'mobile-web' | 'unsupported' | 'native-plugin'

export interface NotificationPermissionHook {
  permission: NotificationPermissionState
  supported: boolean
  reason: NotificationUnavailableReason | null
  request: () => Promise<boolean>
  openSettings: (() => void) | null
}

interface PermissionReading {
  permission: NotificationPermissionState
  reason: NotificationUnavailableReason | null
}

const permissionListeners = new Set<(reading: PermissionReading) => void>()

function webReading(): PermissionReading {
  if (isMobileWeb()) return { permission: 'unsupported', reason: 'mobile-web' }
  if (!isDesktopWebNotificationsSupported()) {
    return { permission: 'unsupported', reason: 'unsupported' }
  }
  return { permission: Notification.permission, reason: null }
}

async function nativeReading(): Promise<PermissionReading> {
  try {
    if (APP_PLATFORM === 'windows') {
      return { permission: await readWindowsNotificationPermission(), reason: null }
    }
    const { isPermissionGranted } = await import('@tauri-apps/plugin-notification')
    return {
      permission: (await isPermissionGranted()) ? 'granted' : 'default',
      reason: null,
    }
  } catch {
    return { permission: 'unsupported', reason: 'native-plugin' }
  }
}

function applyNative(
  next: PermissionReading,
  current: NotificationPermissionState,
  reason: NotificationUnavailableReason | null,
): PermissionReading {
  if (next.permission === 'unsupported' || next.permission === 'granted') return next
  if (next.permission === 'denied') return next
  return {
    permission: current === 'denied' ? 'denied' : 'default',
    reason: current === 'unsupported' ? null : reason,
  }
}

export function useNotificationPermission(): NotificationPermissionHook {
  const native = APP_PLATFORM !== 'web'
  const initial = native ? { permission: 'default' as const, reason: null } : webReading()
  const [permission, setPermission] = useState<NotificationPermissionState>(initial.permission)
  const [reason, setReason] = useState<NotificationUnavailableReason | null>(initial.reason)
  const requestVersion = useRef(0)
  const permissionRef = useRef(permission)
  const reasonRef = useRef(reason)

  useEffect(() => {
    permissionRef.current = permission
    reasonRef.current = reason
  }, [permission, reason])

  const apply = useCallback((next: PermissionReading) => {
    setPermission(next.permission)
    setReason(next.reason)
    for (const listener of permissionListeners) listener(next)
  }, [])

  useEffect(() => {
    const listener = (next: PermissionReading) => {
      setPermission(next.permission)
      setReason(next.reason)
    }
    permissionListeners.add(listener)
    return () => {
      permissionListeners.delete(listener)
    }
  }, [])

  useEffect(() => {
    if (!native) return

    let active = true
    const version = requestVersion.current
    void (async () => {
      const next = await nativeReading()
      if (active && version === requestVersion.current) {
        apply(applyNative(next, permissionRef.current, reasonRef.current))
      }
    })()

    return () => {
      active = false
    }
  }, [native, apply])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return
      if (!native) {
        apply(webReading())
        return
      }

      const version = requestVersion.current
      void (async () => {
        const next = await nativeReading()
        if (version === requestVersion.current) {
          apply(applyNative(next, permissionRef.current, reasonRef.current))
        }
      })()
    }

    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [native, apply])

  const request = useCallback(async (): Promise<boolean> => {
    if (permission === 'granted') return true
    if (permission === 'unsupported') return false

    requestVersion.current += 1

    if (native) {
      if (APP_PLATFORM === 'windows') {
        try {
          const permission = await readWindowsNotificationPermission()
          apply({ permission, reason: null })
          return permission === 'granted'
        } catch {
          apply({ permission: 'unsupported', reason: 'native-plugin' })
          return false
        }
      }
      try {
        const { isPermissionGranted, requestPermission } =
          await import('@tauri-apps/plugin-notification')
        if (await isPermissionGranted()) {
          apply({ permission: 'granted', reason: null })
          return true
        }
        const result = await requestPermission()
        const next: PermissionReading =
          result === 'granted'
            ? { permission: 'granted', reason: null }
            : result === 'denied'
              ? { permission: 'denied', reason: null }
              : { permission: 'default', reason: null }
        apply(next)
        return next.permission === 'granted'
      } catch {
        apply({ permission: 'unsupported', reason: 'native-plugin' })
        return false
      }
    }

    if (
      !isDesktopWebNotificationsSupported() ||
      typeof Notification.requestPermission !== 'function'
    ) {
      apply(webReading())
      return false
    }

    try {
      const result = await Notification.requestPermission()
      apply({ permission: result, reason: null })
      return result === 'granted'
    } catch {
      apply({ permission: 'unsupported', reason: 'unsupported' })
      return false
    }
  }, [native, permission, apply])

  const canOpenSettings = isAndroid() || APP_PLATFORM === 'ios'

  return {
    permission,
    supported: permission !== 'unsupported',
    reason,
    request,
    openSettings: canOpenSettings ? openNotificationSettings : null,
  }
}
