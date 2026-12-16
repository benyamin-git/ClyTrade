import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import { useBackgroundSync } from '@/features/alerts/logic/useBackgroundSync'
import { useForegroundAlerts } from '@/features/alerts/logic/useForegroundAlerts'
import { useAutoPriceSync } from '@/features/portfolio/logic/useAutoPriceSync'
import { useSymbolMappingSync } from '@/market/useSymbolMappingSync'
import { DEFAULT_CALCULATOR_PATH } from '@/features/calculations/registry'
import { OnboardingGate } from '@/features/onboarding/OnboardingGate'
import { OnboardingProvider } from '@/features/onboarding/OnboardingContext'
import { consumeNativePendingRoute } from '@/lib/native'
import { requestPersistentStorage } from '@/lib/storage'
import { APP_PLATFORM } from '@/lib/version'
import { SettingsI18nBridge } from './SettingsI18nBridge'
import { SampleUndoBanner } from './SampleUndoBanner'
import { router } from './router'
import { UpdateBanner } from './UpdateBanner'
import { WindowsClosePrompt } from './shell/WindowsClosePrompt'

function notificationTapRoute(payload: unknown): string | null {
  if (payload === null || typeof payload !== 'object') return null
  const record = payload as Record<string, unknown>
  const notification =
    record.notification !== null && typeof record.notification === 'object'
      ? (record.notification as Record<string, unknown>)
      : null
  const nestedExtra =
    notification?.extra !== null && typeof notification?.extra === 'object'
      ? (notification.extra as Record<string, unknown>)
      : null
  const flatExtra =
    record.extra !== null && typeof record.extra === 'object'
      ? (record.extra as Record<string, unknown>)
      : null
  const route = nestedExtra?.route ?? flatExtra?.route ?? record.route
  return route === '/alerts/overview' ? route : null
}

function BackgroundSync(): null {
  useBackgroundSync()
  return null
}

function ForegroundAlerts(): null {
  useForegroundAlerts()
  return null
}

function AutoPriceSync(): null {
  useAutoPriceSync()
  return null
}

function SymbolMappingSync(): null {
  useSymbolMappingSync()
  return null
}

export function AppRoot() {
  useEffect(() => {
    void requestPersistentStorage()
  }, [])

  useEffect(() => {
    const openPendingRoute = () => {
      const route = consumeNativePendingRoute()
      if (route) void router.navigate(route)
    }

    openPendingRoute()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') openPendingRoute()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', openPendingRoute)

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', openPendingRoute)
    }
  }, [])

  useEffect(() => {
    if (APP_PLATFORM === 'web') return
    let active = true
    let unlisten: (() => void) | null = null
    let unlistenRoute: (() => void) | null = null

    void import('@tauri-apps/plugin-notification')
      .then(({ onAction }) =>
        onAction((notification) => {
          const route = notificationTapRoute(notification)
          if (route) void router.navigate(route)
        }),
      )
      .then((listener) => {
        if (!active) {
          void listener.unregister()
          return
        }
        unlisten = () => void listener.unregister()
      })
      .catch(() => undefined)

    void import('@tauri-apps/api/event')
      .then(({ listen }) =>
        listen<string>('notification-route', (event) => {
          if (event.payload === '/alerts/overview') void router.navigate(event.payload)
        }),
      )
      .then((stop) => {
        if (!active) {
          stop()
          return
        }
        unlistenRoute = stop
      })
      .catch(() => undefined)

    return () => {
      active = false
      unlisten?.()
      unlistenRoute?.()
    }
  }, [])

  return (
    <SettingsI18nBridge>
      <OnboardingProvider
        onFirstRunComplete={() => {
          void router.navigate(DEFAULT_CALCULATOR_PATH, { replace: true })
        }}
      >
        <OnboardingGate>
          <BackgroundSync />
          <ForegroundAlerts />
          <AutoPriceSync />
          <SymbolMappingSync />
          <RouterProvider router={router} />
          <SampleUndoBanner />
          <UpdateBanner />
          <WindowsClosePrompt />
        </OnboardingGate>
      </OnboardingProvider>
    </SettingsI18nBridge>
  )
}
