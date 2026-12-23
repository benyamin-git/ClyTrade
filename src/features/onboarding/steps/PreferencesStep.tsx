import { APP_PLATFORM } from '@/lib/version'
import { useI18n } from '@/i18n/I18nContext'
import { PreferencesSettingsCards } from '@/features/settings/components/PreferencesSettingsCards'

export interface PreferencesStepProps {
  onValidityChange: (valid: boolean) => void
  onSaveStateChange?: (state: { pending: boolean; error: string | null }) => void
  externalSaveError?: string | null
}

export function PreferencesStep({
  onValidityChange,
  onSaveStateChange,
  externalSaveError,
}: PreferencesStepProps) {
  const { t } = useI18n()

  return (
    <section className="flex flex-col gap-4">
      <h1 id="onboarding-step-title" className="type-heading text-on-surface">
        {t('onboarding.steps.preferences')}
      </h1>
      <PreferencesSettingsCards
        onValidityChange={onValidityChange}
        onSaveStateChange={onSaveStateChange}
        externalSaveError={externalSaveError}
        showWindowsCloseBehavior={APP_PLATFORM === 'windows'}
      />
    </section>
  )
}
