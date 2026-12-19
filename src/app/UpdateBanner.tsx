import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useI18n } from '@/i18n/I18nContext'
import { Button } from '@/ui/components/Button'
import { startPwaUpdateChecks } from './pwaUpdate'

export function UpdateBanner() {
  const { t } = useI18n()
  const [registerError, setRegisterError] = useState(false)
  const cleanupRef = useRef<(() => void) | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      cleanupRef.current?.()
      cleanupRef.current = null
    }
  }, [])

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_swUrl, registration) => {
      if (!registration || !mountedRef.current) return
      cleanupRef.current?.()
      cleanupRef.current = startPwaUpdateChecks(registration)
    },
    onRegisterError: () => {
      setRegisterError(true)
    },
  })

  if (needRefresh) {
    return (
      <output className="fixed inset-x-4 bottom-[calc(var(--spacing-safe-bottom)+1rem)] z-40 mx-auto flex max-w-md items-center gap-3 rounded-app-lg bg-primary-container py-3 pe-3 ps-4 text-on-primary-container">
        <span className="flex-1 text-sm">{t('update.available')}</span>
        <Button size="sm" onClick={() => void updateServiceWorker(true)}>
          {t('update.reload')}
        </Button>
        <Button
          size="sm"
          variant="text"
          className="text-on-primary-container!"
          onClick={() => setNeedRefresh(false)}
        >
          {t('update.dismiss')}
        </Button>
      </output>
    )
  }

  if (registerError) {
    return (
      <div
        role="alert"
        className="fixed inset-x-4 bottom-[calc(var(--spacing-safe-bottom)+1rem)] z-40 mx-auto flex max-w-md items-center gap-3 rounded-app-lg bg-error-container py-3 pe-3 ps-4 text-on-error-container"
      >
        <span className="flex-1 text-sm">{t('update.registerFailed')}</span>
        <Button
          size="sm"
          variant="text"
          className="text-on-error-container!"
          onClick={() => setRegisterError(false)}
        >
          {t('update.dismiss')}
        </Button>
      </div>
    )
  }

  return null
}
