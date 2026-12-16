import { invoke } from '@tauri-apps/api/core'
import { APP_PLATFORM } from './version'

export interface NativeBackgroundStatus {
  month: string
  coingeckoRequests: number
  limit: number
}

export function isAndroid(): boolean {
  return APP_PLATFORM === 'android' || APP_PLATFORM === 'androideabi'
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

export async function resetNativeBackgroundState(): Promise<void> {
  if (APP_PLATFORM === 'windows') {
    await invoke('reset_background_state')
    return
  }
  if (isAndroid()) {
    window.ClyTradeNative?.resetBackgroundState?.()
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
  return {
    month: value.month,
    coingeckoRequests: Math.floor(value.coingeckoRequests),
    limit: value.limit,
  }
}

export function consumeNativePendingRoute(): string | null {
  if (!isAndroid()) return null
  const route = window.ClyTradeNative?.consumePendingRoute?.()
  return typeof route === 'string' && route.length > 0 ? route : null
}

export async function clearNativeEvents(): Promise<void> {
  if (APP_PLATFORM === 'windows') {
    await invoke('clear_background_events')
    return
  }
  if (isAndroid()) {
    window.ClyTradeNative?.clearBackgroundEvents?.()
  }
}
