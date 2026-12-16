import { useI18n } from '@/i18n/I18nContext'
import { LOCALES } from '@/i18n/locales'
import { SegmentedControl } from '@/ui/components/SegmentedControl'

export function WelcomeStep() {
  const { t, locale, setLocale } = useI18n()

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="type-label text-primary">{t('onboarding.brand')}</p>
        <h1 id="onboarding-step-title" className="type-display text-on-surface">
          {t('onboarding.welcome.title')}
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">{t('onboarding.welcome.intro')}</p>
      </div>
      <div className="glass-sub flex flex-col gap-3 p-4 sm:max-w-md">
        <span className="type-label text-on-surface-variant">
          {t('onboarding.welcome.language')}
        </span>
        <SegmentedControl
          value={locale}
          options={LOCALES.map((item) => ({ value: item.id, label: item.label }))}
          onChange={(next) => void setLocale(next).catch(() => undefined)}
          ariaLabel={t('onboarding.welcome.language')}
          fullWidth
        />
      </div>
      <p className="max-w-2xl text-xs text-on-surface-variant">
        {t('onboarding.welcome.localFirst')}
      </p>
    </section>
  )
}
