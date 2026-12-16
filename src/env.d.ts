/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __APP_VERSION__: string
declare const __APP_PLATFORM__: string

interface ClyTradeNativeBridge {
  setDarkTheme(dark: boolean): void
  setBackgroundMonitoring?: (enabled: boolean) => boolean | void
  writeBackgroundSnapshot?: (json: string) => boolean | void
  readBackgroundEvents?: () => string
  ackBackgroundEvents?: (idsJson: string) => void
  clearBackgroundEvents?: () => void
  resetBackgroundState?: () => void
  readBackgroundStatus?: () => string
  showAlertNotification?: (payloadJson: string) => boolean | void
  consumePendingRoute?: () => string
  openNotificationSettings?: () => void
}

interface Window {
  ClyTradeNative?: ClyTradeNativeBridge
}
