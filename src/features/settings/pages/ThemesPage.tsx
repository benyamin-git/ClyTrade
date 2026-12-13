import { Check, Info } from 'lucide-react'
import { useI18n } from '@/i18n/I18nContext'
import { ACCENTS } from '@/theme/accents'
import { FONTS } from '@/theme/fonts'
import { useTheme } from '@/theme/ThemeContext'
import { THEMES } from '@/theme/theme'
import { cn } from '@/lib/cn'
import { ToggleField } from '@/ui/components/ToggleField'
import { ViewportPage } from '@/ui/layout/ViewportPage'

const CHART_BARS = [
  { height: 'h-2', color: 'bg-primary' },
  { height: 'h-3', color: 'bg-secondary' },
  { height: 'h-2', color: 'bg-tertiary' },
  { height: 'h-4', color: 'bg-primary' },
  { height: 'h-3', color: 'bg-secondary' },
  { height: 'h-5', color: 'bg-tertiary' },
] as const

export function ThemesPage() {
  const { t } = useI18n()
  const { theme, setTheme, accent, setAccent, font, setFont, glass, setGlass } = useTheme()

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <p className="flex items-start gap-2 text-xs text-on-surface-variant">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t('themes.footer')}
        </p>

        <h2 className="type-label text-on-surface-variant">{t('nav.themes')}</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {THEMES.map((themeId) => {
            const active = themeId === theme
            return (
              <button
                key={themeId}
                type="button"
                onClick={() => setTheme(themeId)}
                aria-pressed={active}
                aria-label={t(`theme.${themeId}.label`)}
                className={cn(
                  'flex flex-col gap-3 rounded-app-md border p-3 text-start transition-colors',
                  active
                    ? 'border-primary-line bg-primary-surface'
                    : 'border-outline-variant hover:border-outline',
                )}
              >
                <span
                  data-theme={themeId}
                  data-accent={accent}
                  aria-hidden
                  className="flex h-32 flex-col gap-2 rounded-app-sm border border-outline-variant/40 bg-background p-3"
                >
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-primary" />
                    <span className="h-1.5 w-1/3 rounded-full bg-on-surface/30" />
                    <span className="ms-auto h-1 w-6 rounded-full bg-surface-container-high" />
                  </span>
                  <span className="flex min-h-0 flex-1 gap-2">
                    <span className="flex min-w-0 flex-1 flex-col justify-between rounded-app-xs border border-outline-variant/30 bg-surface-container-low p-2">
                      <span className="flex flex-col gap-1">
                        <span className="h-1.5 w-3/4 rounded-full bg-on-surface/35" />
                        <span className="h-1.5 w-1/2 rounded-full bg-on-surface/20" />
                      </span>
                      <span className="flex items-end gap-1">
                        {CHART_BARS.map((bar, index) => (
                          <span
                            key={index}
                            className={cn('w-1.5 flex-1 rounded-app-xs', bar.height, bar.color)}
                          />
                        ))}
                      </span>
                    </span>
                    <span className="flex w-1/3 flex-col gap-2">
                      <span className="h-3 rounded-app-xs bg-surface-container-high" />
                      <span className="h-3 rounded-app-xs bg-surface-container-high" />
                      <span className="mt-auto h-4 rounded-app-full bg-primary" />
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {t(`theme.${themeId}.label`)}
                    </span>
                    <span className="block text-2xs leading-tight text-on-surface-variant">
                      {t(`theme.${themeId}.description`)}
                    </span>
                  </span>
                  {active ? <Check className="size-4 shrink-0 text-primary" /> : null}
                </span>
              </button>
            )
          })}
        </div>

        <div className="glass-sub flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-medium">{t('themes.accent')}</h2>
            <p className="text-xs text-on-surface-variant">{t('themes.accentDescription')}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {ACCENTS.map((accentId) => {
              const active = accentId === accent
              const label = t(`accent.${accentId}`)
              return (
                <button
                  key={accentId}
                  type="button"
                  onClick={() => setAccent(accentId)}
                  aria-pressed={active}
                  aria-label={label}
                  title={label}
                  className={cn(
                    'flex flex-col items-center gap-2 rounded-app-md border p-2 transition-colors',
                    active
                      ? 'border-primary-line bg-primary-surface'
                      : 'border-outline-variant hover:border-outline',
                  )}
                >
                  <span
                    data-theme={theme}
                    data-accent={accentId}
                    aria-hidden
                    className="flex h-10 items-center justify-center gap-1"
                  >
                    <span className="size-6 rounded-app-full border border-outline-variant/40 bg-primary" />
                    <span className="size-3.5 rounded-app-full border border-outline-variant/40 bg-secondary" />
                    <span className="size-2.5 rounded-app-full border border-outline-variant/40 bg-tertiary" />
                  </span>
                  <span className="flex w-full items-center justify-center gap-1">
                    <span className="truncate text-2xs leading-tight text-on-surface-variant">
                      {label}
                    </span>
                    {active ? <Check className="size-3 shrink-0 text-primary" /> : null}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="glass-sub flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-medium">{t('themes.font')}</h2>
            <p className="text-xs text-on-surface-variant">{t('themes.fontDescription')}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {FONTS.map((fontId) => {
              const active = font === fontId
              return (
                <button
                  key={fontId}
                  type="button"
                  onClick={() => setFont(fontId)}
                  aria-pressed={active}
                  className={cn(
                    'flex flex-col gap-2 rounded-app-md border p-3 text-start transition-colors',
                    active
                      ? 'border-primary-line bg-primary-surface'
                      : 'border-outline-variant hover:border-outline',
                  )}
                >
                  <span
                    aria-hidden
                    dir="auto"
                    style={{
                      fontFamily:
                        fontId === 'app'
                          ? 'var(--app-font-sample-app)'
                          : 'var(--app-font-sample-system)',
                    }}
                    className="flex h-12 items-center rounded-app-xs border border-outline-variant/40 bg-surface-container-lowest px-3 text-lg font-medium"
                  >
                    {t('themes.fontSample')}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {t(fontId === 'app' ? 'themes.fontApp' : 'themes.fontSystem')}
                    </span>
                    {active ? <Check className="size-4 shrink-0 text-primary" /> : null}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="glass-sub flex flex-col gap-3 p-4">
          <ToggleField
            label={t('themes.glass')}
            hint={t('themes.glassDescription')}
            checked={glass === 'on'}
            onChange={(checked) => setGlass(checked ? 'on' : 'off')}
          />
        </div>
      </div>
    </ViewportPage>
  )
}
