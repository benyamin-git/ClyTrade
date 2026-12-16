import { Info } from 'lucide-react'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { PreferencesSettingsCards } from '@/features/settings/components/PreferencesSettingsCards'
import { useI18n } from '@/i18n/I18nContext'
import { APP_PLATFORM, APP_VERSION, isPlatformId } from '@/lib/version'
import { ViewportPage } from '@/ui/layout/ViewportPage'

function PreferencesForm() {
  const { t } = useI18n()
  const platform = isPlatformId(APP_PLATFORM) ? t(`platform.${APP_PLATFORM}`) : APP_PLATFORM

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <p className="flex items-start gap-2 text-xs text-on-surface-variant">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t('preferences.footerNote')}
        </p>

        <PreferencesSettingsCards className="flex flex-col gap-4" />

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
