import { useI18n } from '@/i18n/I18nContext'

export function CalculatorStep() {
  const { t } = useI18n()
  const concepts = [
    ['priceLevelsTitle', 'priceLevelsBody'],
    ['riskPriorityTitle', 'riskPriorityBody'],
    ['feesTitle', 'feesBody'],
    ['leverageTitle', 'leverageBody'],
  ] as const

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 id="onboarding-step-title" className="type-heading text-on-surface">
          {t('onboarding.calculations.title')}
        </h1>
        <p className="text-sm text-on-surface-variant">
          {t('onboarding.calculations.description')}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {concepts.map(([titleKey, bodyKey]) => (
          <article key={titleKey} className="glass-sub flex flex-col gap-2 p-4">
            <h2 className="text-sm font-semibold text-on-surface">
              {t(`onboarding.calculations.concepts.${titleKey}`)}
            </h2>
            <p className="text-xs text-on-surface-variant">
              {t(`onboarding.calculations.concepts.${bodyKey}`)}
            </p>
          </article>
        ))}
      </div>
      <section className="rounded-app-md border border-primary-line bg-primary-surface p-4">
        <h2 className="type-label text-primary">{t('onboarding.calculations.exampleTitle')}</h2>
        <ul className="mt-2 flex flex-col gap-1.5 text-sm text-on-surface">
          <li>{t('onboarding.calculations.exampleRisk')}</li>
          <li>{t('onboarding.calculations.exampleSize')}</li>
          <li>{t('onboarding.calculations.exampleRr')}</li>
          <li>{t('onboarding.calculations.exampleFees')}</li>
        </ul>
      </section>
    </section>
  )
}
