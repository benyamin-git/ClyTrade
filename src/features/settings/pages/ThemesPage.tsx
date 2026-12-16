import { Info } from 'lucide-react'
import { useI18n } from '@/i18n/I18nContext'
import { AppearanceSettings } from '@/features/settings/components/AppearanceSettings'
import { ViewportPage } from '@/ui/layout/ViewportPage'

export function ThemesPage() {
  const { t } = useI18n()

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <p className="flex items-start gap-2 text-xs text-on-surface-variant">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t('themes.footer')}
        </p>

        <AppearanceSettings />
      </div>
    </ViewportPage>
  )
}
