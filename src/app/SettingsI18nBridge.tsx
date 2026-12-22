import type { ReactNode } from 'react'
import { usePreferences } from '@/features/settings/SettingsContext'
import { I18nProvider } from '@/i18n/I18nProvider'

export function SettingsI18nBridge({ children }: { children: ReactNode }) {
  const { preferences, ready, updatePreferences } = usePreferences()
  return (
    <I18nProvider
      preference={ready ? preferences.language : undefined}
      simplifiedNumbers={preferences.simplifiedNumbers}
      onPreferenceChange={(language) => updatePreferences({ language })}
    >
      {children}
    </I18nProvider>
  )
}
