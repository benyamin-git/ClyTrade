import type { ReactNode } from 'react'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import { OnboardingFlow } from './OnboardingFlow'
import { useOnboarding } from './OnboardingContext'

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { mode } = useOnboarding()
  const { ready } = usePreferences()
  const { t } = useI18n()

  if (mode === 'first-run') {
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
