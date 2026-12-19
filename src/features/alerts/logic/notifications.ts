import type { AlertEvent } from '@/data/models/price'
import type { Translator } from '@/i18n/translate'
import { readWindowsNotificationPermission, showWindowsNotification } from '@/lib/native'
import { APP_PLATFORM } from '@/lib/version'

export interface NotificationPayload {
  title: string
  body: string
  tag: string
  route?: string
}

export type NotificationFailureReason =
  'permission' | 'unsupported' | 'service-worker' | 'web' | 'native' | 'routing'

export interface NotificationResult {
  ok: boolean
  channel?: 'service-worker' | 'web' | 'android-bridge' | 'native'
  error?: NotificationFailureReason
}

export const NOTIFICATION_FAILURE_TTL_MS = 60_000
const SERVICE_WORKER_READY_TIMEOUT_MS = 1_500
const GROUP_TAG = 'clytrade-alerts'
const MAX_ITEMS = 5
export const ALERTS_ROUTE = '/alerts/overview'

const MOBILE_WEB_AGENT = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|IEMobile|Opera Mini/i

let failure: NotificationFailureReason | null = null
let failureTimer: ReturnType<typeof setTimeout> | null = null
const failureListeners = new Set<() => void>()

function emitFailure(): void {
  for (const listener of failureListeners) listener()
}

export function isMobileWeb(): boolean {
  if (APP_PLATFORM !== 'web' || typeof navigator === 'undefined') return false
  const userAgent = navigator.userAgent ?? ''
  if (MOBILE_WEB_AGENT.test(userAgent)) return true
  return /Macintosh/i.test(userAgent) && (navigator.maxTouchPoints ?? 0) > 1
}

export function isDesktopWebNotificationsSupported(): boolean {
  return APP_PLATFORM === 'web' && !isMobileWeb() && typeof Notification !== 'undefined'
}

export function recordNotificationFailure(reason: NotificationFailureReason): void {
  failure = reason
  if (failureTimer !== null) clearTimeout(failureTimer)
  failureTimer = setTimeout(() => {
    failure = null
    failureTimer = null
    emitFailure()
  }, NOTIFICATION_FAILURE_TTL_MS)
  emitFailure()
}

export function clearNotificationFailure(): void {
  if (failureTimer !== null) {
    clearTimeout(failureTimer)
    failureTimer = null
  }
  if (failure === null) return
  failure = null
  emitFailure()
}

export function getNotificationFailure(): NotificationFailureReason | null {
  return failure
}

export function subscribeNotificationFailure(listener: () => void): () => void {
  failureListeners.add(listener)
  return () => {
    failureListeners.delete(listener)
  }
}

export function buildGroupedNotification(
  events: readonly AlertEvent[],
  t: Translator,
): NotificationPayload | null {
  if (events.length === 0) return null

  const items = events.slice(0, MAX_ITEMS).map((event) => {
    const item = t('notifications.item', {
      symbol: event.symbol,
      kind: t(`alerts.kinds.${event.kind}`),
      level: formatPlainPrice(event.level ?? event.price),
    })
    const note = event.note?.trim()
    return note ? t('notifications.itemNote', { item, note }) : item
  })

  const remaining = events.length - MAX_ITEMS
  if (remaining > 0) items.push(t('notifications.more', { count: remaining }))

  const title = t('notifications.title').trim() || t('notifications.fallbackTitle')
  return { title, body: items.join('\n'), tag: GROUP_TAG }
}

function formatPlainPrice(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  if (value === 0) return '0'
  const text = String(value)
  if (!/[eE]/.test(text)) return text
  const negative = text.startsWith('-')
  const unsigned = negative ? text.slice(1) : text
  const [mantissa = '', exponentText = '0'] = unsigned.toLowerCase().split('e')
  const exponent = Number(exponentText)
  const [integerPart = '', fractionPart = ''] = mantissa.split('.')
  const digits = integerPart + fractionPart
  const decimalIndex = integerPart.length + exponent
  let result: string
  if (decimalIndex <= 0) {
    result = `0.${'0'.repeat(-decimalIndex)}${digits}`
  } else if (decimalIndex >= digits.length) {
    result = `${digits}${'0'.repeat(decimalIndex - digits.length)}`
  } else {
    result = `${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`
  }
  return negative ? `-${result}` : result
}

function openAlerts(route = ALERTS_ROUTE): void {
  window.focus()
  window.location.hash = `#${route}`
}

async function serviceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  const container = navigator.serviceWorker
  if (!container) return null
  if (typeof container.getRegistration === 'function') {
    const existing = await container.getRegistration().catch(() => null)
    if (existing && typeof existing.showNotification === 'function') return existing
  }
  const ready = container.ready
  if (!ready || typeof ready.then !== 'function') return null
  let timer: ReturnType<typeof setTimeout> | null = null
  try {
    return await Promise.race([
      ready
        .then((registration) =>
          registration && typeof registration.showNotification === 'function' ? registration : null,
        )
        .catch(() => null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), SERVICE_WORKER_READY_TIMEOUT_MS)
      }),
    ])
  } finally {
    if (timer !== null) clearTimeout(timer)
  }
}

async function showWebNotification(payload: NotificationPayload): Promise<NotificationResult> {
  if (isMobileWeb()) return { ok: false, error: 'unsupported' }
  if (!isDesktopWebNotificationsSupported()) {
    return { ok: false, error: 'unsupported' }
  }
  if (Notification.permission !== 'granted') return { ok: false, error: 'permission' }

  const route = payload.route ?? ALERTS_ROUTE
  const registration = await serviceWorkerRegistration()
  if (registration) {
    let shown = true
    try {
      await registration.showNotification(payload.title, {
        body: payload.body,
        tag: payload.tag,
        data: { route, url: route },
      })
    } catch {
      shown = false
    }
    if (shown) return { ok: true, channel: 'service-worker' }
  }

  try {
    const notification = new Notification(payload.title, {
      body: payload.body,
      tag: payload.tag,
      data: { route, url: route },
    })
    notification.onclick = () => openAlerts(route)
    return { ok: true, channel: 'web' }
  } catch {
    recordNotificationFailure('web')
    return { ok: false, error: 'web' }
  }
}

async function showNativeNotification(payload: NotificationPayload): Promise<NotificationResult> {
  if (APP_PLATFORM === 'android' || APP_PLATFORM === 'androideabi') {
    const bridge = window.ClyTradeNative?.showAlertNotification
    if (typeof bridge === 'function') {
      let result: boolean | void | undefined
      try {
        result = bridge(JSON.stringify({ ...payload, route: payload.route ?? ALERTS_ROUTE }))
      } catch {
        result = false
      }
      if (result !== false) return { ok: true, channel: 'android-bridge' }
    }
  }
  if (APP_PLATFORM === 'windows') {
    try {
      if ((await readWindowsNotificationPermission()) !== 'granted') {
        return { ok: false, error: 'permission' }
      }
      await showWindowsNotification(payload.title, payload.body, payload.route ?? ALERTS_ROUTE)
      return { ok: true, channel: 'native' }
    } catch {
      recordNotificationFailure('native')
      return { ok: false, error: 'native' }
    }
  }
  try {
    const { isPermissionGranted, sendNotification } =
      await import('@tauri-apps/plugin-notification')
    if (!(await isPermissionGranted())) return { ok: false, error: 'permission' }
    await sendNotification({
      title: payload.title,
      body: payload.body,
      extra: { route: payload.route ?? ALERTS_ROUTE },
    })
    return { ok: true, channel: 'native' }
  } catch {
    recordNotificationFailure('native')
    return { ok: false, error: 'native' }
  }
}

export async function showNotification(payload: NotificationPayload): Promise<NotificationResult> {
  if (APP_PLATFORM === 'web') return showWebNotification(payload)
  return showNativeNotification(payload)
}
