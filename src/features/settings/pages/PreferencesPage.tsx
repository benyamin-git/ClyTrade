import { BackgroundMonitoringCard } from '@/features/alerts/components/BackgroundMonitoringCard'
import { SymbolMappingNotice } from '@/features/alerts/components/SymbolMappingNotice'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { PreferencesSettingsCards } from '@/features/settings/components/PreferencesSettingsCards'
import { useI18n } from '@/i18n/I18nContext'
import { useOnboarding } from '@/features/onboarding/OnboardingContext'
import { APP_PLATFORM, APP_VERSION, isPlatformId } from '@/lib/version'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { ViewportPage } from '@/ui/layout/ViewportPage'

function PreferencesForm() {
  const { t } = useI18n()
  const { reopen } = useOnboarding()
  const platform = isPlatformId(APP_PLATFORM) ? t(`platform.${APP_PLATFORM}`) : APP_PLATFORM

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <PreferencesSettingsCards className="flex flex-col gap-4" />

        <SymbolMappingNotice />
        <BackgroundMonitoringCard />

        <Card title={t('preferences.setupTitle')}>
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <p className="flex-1 text-xs text-on-surface-variant">
              {t('preferences.setupDescription')}
            </p>
            <Button size="sm" variant="outlined" onClick={reopen}>
              {t('preferences.runSetup')}
            </Button>
          </div>
        </Card>

        <p className="text-xs text-on-surface-variant">
          ClyTrade {APP_VERSION} · {platform}
        </p>
      </div>
    </ViewportPage>
  )
}

export function PreferencesPage() {
  return (
    <PreferencesGate>
      <PreferencesForm />
    </PreferencesGate>
  )
}
