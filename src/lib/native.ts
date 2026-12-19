import { invoke } from '@tauri-apps/api/core'
import { APP_PLATFORM } from './version'

export interface NativeBackgroundStatus {
  month: string
  coingeckoRequests: number
  limit: number
  lastRunAt: number | null
  lastRunOk: boolean | null
  lastError: string | null
}

export const NATIVE_NOTIFICATION_ROUTE_EVENT = 'clytrade:notification-route'

export type WindowsNotificationPermission = 'granted' | 'denied'

export function isAndroid(): boolean {
  return APP_PLATFORM === 'android' || APP_PLATFORM === 'androideabi'
}

export async function readWindowsNotificationPermission(): Promise<WindowsNotificationPermission> {
  if (APP_PLATFORM !== 'windows') throw new Error('Windows notifications are unavailable')
  const state = await invoke<string>('notification_permission_state')
  if (state === 'granted' || state === 'denied') return state
  throw new Error('Invalid Windows notification permission state')
}

export async function showWindowsNotification(
  title: string,
  body: string,
  route: string,
): Promise<void> {
  if (APP_PLATFORM !== 'windows') throw new Error('Windows notifications are unavailable')
  await invoke('show_foreground_notification', { title, body, route })
}

export function subscribeNativeNotificationRoute(listener: (route: string) => void): () => void {
  if (!isAndroid() || typeof window === 'undefined') return () => undefined
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail
    if (typeof detail === 'string' && detail.length > 0) listener(detail)
  }
  window.addEventListener(NATIVE_NOTIFICATION_ROUTE_EVENT, handler)
  return () => window.removeEventListener(NATIVE_NOTIFICATION_ROUTE_EVENT, handler)
}

export function openNotificationSettings(): void {
  if (isAndroid()) {
    window.ClyTradeNative?.openNotificationSettings?.()
  }
}

export function isBackgroundPlatform(): boolean {
  return APP_PLATFORM === 'windows' || isAndroid()
}

export async function setNativeBackgroundMonitoring(enabled: boolean): Promise<boolean> {
  if (!isAndroid()) return true
  const bridge = window.ClyTradeNative?.setBackgroundMonitoring
  if (typeof bridge !== 'function') return false
  try {
    return bridge(enabled) !== false
  } catch {
    return false
  }
}

export async function writeNativeSnapshot(json: string): Promise<boolean> {
  if (APP_PLATFORM === 'windows') {
    await invoke('write_background_snapshot', { json })
    return true
  }
  if (isAndroid()) {
    const bridge = window.ClyTradeNative?.writeBackgroundSnapshot
    if (typeof bridge !== 'function') return false
    try {
      return bridge(json) !== false
    } catch {
      return false
    }
  }
  return false
}

export async function readNativeEvents(): Promise<string> {
  if (APP_PLATFORM === 'windows') {
    const result = await invoke<string>('read_background_events')
    return typeof result === 'string' ? result : ''
  }
  if (isAndroid()) {
    return window.ClyTradeNative?.readBackgroundEvents?.() ?? ''
  }
  return ''
}

export async function ackNativeEvents(ids: string[]): Promise<void> {
  if (APP_PLATFORM === 'windows') {
    await invoke('ack_background_events', { ids })
    return
  }
  if (isAndroid()) {
    window.ClyTradeNative?.ackBackgroundEvents?.(JSON.stringify(ids))
  }
}

export interface ResetNativeBackgroundStateOptions {
  preserveUsage?: boolean
}

export async function resetNativeBackgroundState(
  options: ResetNativeBackgroundStateOptions = {},
): Promise<void> {
  const preserveUsage = options.preserveUsage === true
  if (APP_PLATFORM === 'windows') {
    await invoke('reset_background_state', { preserveUsage })
    return
  }
  if (isAndroid()) {
    window.ClyTradeNative?.resetBackgroundState?.(preserveUsage)
  }
}

export async function readNativeBackgroundStatus(): Promise<NativeBackgroundStatus | null> {
  let raw: unknown = null
  try {
    if (APP_PLATFORM === 'windows') {
      raw = await invoke<unknown>('read_background_status')
    } else if (isAndroid()) {
      const json = window.ClyTradeNative?.readBackgroundStatus?.()
      raw = typeof json === 'string' && json ? JSON.parse(json) : null
    }
  } catch {
    return null
  }
  if (raw === null || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  if (
    typeof value.month !== 'string' ||
    typeof value.coingeckoRequests !== 'number' ||
    !Number.isFinite(value.coingeckoRequests) ||
    value.coingeckoRequests < 0 ||
    typeof value.limit !== 'number' ||
    !Number.isFinite(value.limit)
  ) {
    return null
  }
  const lastRunAt =
    typeof value.lastRunAt === 'number' && Number.isFinite(value.lastRunAt) && value.lastRunAt > 0
      ? Math.floor(value.lastRunAt)
      : null
  const lastRunOk = typeof value.lastRunOk === 'boolean' ? value.lastRunOk : null
  const lastError =
    typeof value.lastError === 'string' && value.lastError.trim().length > 0
      ? value.lastError.slice(0, 500)
      : null
  return {
    month: value.month,
    coingeckoRequests: Math.floor(value.coingeckoRequests),
    limit: value.limit,
    lastRunAt,
    lastRunOk,
    lastError,
  }
}

export function consumeNativePendingRoute(): string | null {
  if (!isAndroid()) return null
  const route = window.ClyTradeNative?.consumePendingRoute?.()
  return typeof route === 'string' && route.length > 0 ? route : null
}
