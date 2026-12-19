import type { ReactNode } from 'react'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useDatabaseBlockState } from '@/features/settings/logic/useDatabaseBlockState'
import { useI18n } from '@/i18n/I18nContext'
import { OnboardingFlow } from './OnboardingFlow'
import { useOnboarding } from './OnboardingContext'
import { Button } from '@/ui/components/Button'

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { mode } = useOnboarding()
  const { ready, error } = usePreferences()
  const { t } = useI18n()
  const blockState = useDatabaseBlockState()

  if (blockState !== null) {
    return (
      <div className="relative isolate flex h-dvh flex-col items-center justify-center gap-3 bg-background p-4 text-center text-sm">
        <p role="alert" className="text-error">
          {t('preferences.databaseBlocked')}
        </p>
        <Button onClick={() => window.location.reload()}>{t('shell.reload')}</Button>
      </div>
    )
  }

  if (mode === 'first-run') {
    if (error !== null) {
      return (
        <div className="relative isolate flex h-dvh flex-col items-center justify-center gap-3 bg-background p-4 text-center text-sm">
          <p role="alert" className="text-error">
            {t('preferences.loadFailed')}
          </p>
          <Button onClick={() => window.location.reload()}>{t('shell.reload')}</Button>
        </div>
      )
    }
    if (!ready) {
      return (
        <div className="relative isolate flex h-dvh items-center justify-center bg-background text-sm text-on-surface-variant">
          <p role="status">{t('common.loading')}</p>
        </div>
      )
    }
    return <OnboardingFlow mode="first-run" />
  }

  return (
    <>
      <div
        className="contents"
        inert={mode === 'reopen'}
        aria-hidden={mode === 'reopen' ? true : undefined}
      >
        {children}
      </div>
      {mode === 'reopen' ? <OnboardingFlow mode="reopen" /> : null}
    </>
  )
}
