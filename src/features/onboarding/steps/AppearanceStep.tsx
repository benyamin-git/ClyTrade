import { useI18n } from '@/i18n/I18nContext'
import { AppearanceSettings } from '@/features/settings/components/AppearanceSettings'

export function AppearanceStep() {
  const { t } = useI18n()

  return (
    <section className="flex flex-col gap-4">
      <h1 id="onboarding-step-title" className="type-heading text-on-surface">
        {t('onboarding.steps.appearance')}
      </h1>
      <AppearanceSettings showHeading={false} />
    </section>
  )
}
