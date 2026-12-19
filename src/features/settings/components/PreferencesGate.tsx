import type { ReactNode } from 'react'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useDatabaseBlockState } from '@/features/settings/logic/useDatabaseBlockState'
import { useI18n } from '@/i18n/I18nContext'
import { Button } from '@/ui/components/Button'

export function PreferencesGate({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const { ready, error } = usePreferences()
  const blockState = useDatabaseBlockState()
  if (blockState !== null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center text-sm">
        <p role="alert" className="text-error">
          {t('preferences.databaseBlocked')}
        </p>
        <Button size="sm" onClick={() => window.location.reload()}>
          {t('shell.reload')}
        </Button>
      </div>
    )
  }
  if (error) {
    return (
      <div role="alert" className="flex h-full items-center justify-center text-sm text-error">
        {t('preferences.loadFailed')}
      </div>
    )
  }
  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-on-surface-variant">
        {t('common.loading')}
      </div>
    )
  }
  return <>{children}</>
}
