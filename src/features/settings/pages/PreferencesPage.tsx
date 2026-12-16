import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Info } from 'lucide-react'
import { MARKET_IDS } from '@/data/models/market'
import {
  PREFERENCE_LIMITS,
  validatePreferenceNumber,
  type BoundedPreference,
} from '@/data/models/settings'
import { getMarketApiKey, setMarketApiKey } from '@/data/repositories/settings.repo'
import {
  useNotificationPermission,
  type NotificationPermissionState,
} from '@/features/alerts/logic/useNotificationPermission'
import { usePreferences } from '@/features/settings/SettingsContext'
import { PreferencesGate } from '@/features/settings/components/PreferencesGate'
import { useI18n } from '@/i18n/I18nContext'
import { LOCALES } from '@/i18n/locales'
import type { Translator } from '@/i18n/translate'
import { CURRENCIES, currencySymbol } from '@/lib/currency'
import { TIME_RANGES } from '@/lib/dates'
import { clamp } from '@/lib/money'
import { APP_PLATFORM, APP_VERSION, isPlatformId } from '@/lib/version'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { NumberField } from '@/ui/components/NumberField'
import { SelectField } from '@/ui/components/SelectField'
import { TextField } from '@/ui/components/TextField'
import { ToggleField } from '@/ui/components/ToggleField'
import { ViewportPage } from '@/ui/layout/ViewportPage'

function clampPreference(key: BoundedPreference, value: number): number {
  const limits = PREFERENCE_LIMITS[key]
  return clamp(value, limits.min, limits.max)
}

function notificationStatus(permission: NotificationPermissionState, t: Translator): string {
  switch (permission) {
    case 'granted':
      return t('preferences.notificationsGranted')
    case 'denied':
      return t('preferences.notificationsDenied')
    case 'unsupported':
      return t('preferences.notificationsUnsupported')
    default:
      return t('preferences.notificationsDefault')
  }
}

function MarketKeyField({ initial }: { initial: string }) {
  const { t } = useI18n()
  const [value, setValue] = useState(initial)
  const [visible, setVisible] = useState(false)

  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={t('preferences.coingeckoKey')}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={setValue}
        onBlur={() => void setMarketApiKey(value)}
        hint={t('preferences.coingeckoKeyHint')}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outlined" onClick={() => setVisible((current) => !current)}>
          {visible ? t('preferences.hideKey') : t('preferences.showKey')}
        </Button>
        <Button
          size="sm"
          variant="text"
          onClick={() => {
            setValue('')
            void setMarketApiKey(null)
          }}
        >
          {t('preferences.clearKey')}
        </Button>
      </div>
    </div>
  )
}

function MarketDataCard() {
  const { preferences, updatePreferences } = usePreferences()
  const { t } = useI18n()
  const { permission } = useNotificationPermission()
  const storedKey = useLiveQuery(() => getMarketApiKey(), [])

  return (
    <Card title={t('preferences.marketData')}>
      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <SelectField
          label={t('preferences.priceProvider')}
          value={preferences.priceProvider}
          options={[
            { value: 'auto', label: t('preferences.providerAuto') },
            { value: 'binance', label: t('preferences.providerBinance') },
            { value: 'coingecko', label: t('preferences.providerCoingecko') },
          ]}
          onChange={(value) => updatePreferences({ priceProvider: value })}
          hint={t('preferences.priceProviderHint')}
        />
        <div className="flex flex-col gap-2">
          <p className="type-label text-on-surface-variant">{t('preferences.notifications')}</p>
          <p className="text-sm text-on-surface">{notificationStatus(permission, t)}</p>
          <p className="text-2xs text-on-surface-variant">{t('preferences.notificationsHint')}</p>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <MarketKeyField key={storedKey ?? 'empty'} initial={storedKey ?? ''} />
        </div>
      </div>
    </Card>
  )
}

function PreferencesForm() {
  const { preferences, updatePreferences } = usePreferences()
  const { t, locale, setLocale } = useI18n()
  const [accountError, setAccountError] = useState<string | null>(null)
  const [riskError, setRiskError] = useState<string | null>(null)

  const currencyOptions = useMemo(() => {
    const options = CURRENCIES.map((currency) => ({
      value: currency.code,
      label: `${currency.code} · ${currency.symbol}`,
    }))
    if (CURRENCIES.some((currency) => currency.code === preferences.currency)) return options
    return [{ value: preferences.currency, label: preferences.currency }, ...options]
  }, [preferences.currency])

  const platform = isPlatformId(APP_PLATFORM) ? t(`platform.${APP_PLATFORM}`) : APP_PLATFORM

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <p className="flex items-start gap-2 text-xs text-on-surface-variant">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t('preferences.footerNote')}
        </p>

        <Card title={t('preferences.tradingDefaults')}>
          <div className="grid grid-cols-2 gap-4 p-4 lg:grid-cols-3">
            <SelectField
              label={t('preferences.defaultMarket')}
              value={preferences.defaultMarket}
              options={MARKET_IDS.map((id) => ({ value: id, label: t(`markets.${id}`) }))}
              onChange={(value) => updatePreferences({ defaultMarket: value })}
              hint={t('preferences.defaultMarketHint')}
              className="col-span-2 lg:col-span-1"
            />
            <NumberField
              label={t('fields.accountSize')}
              unit={currencySymbol(preferences.currency)}
              value={preferences.accountSize}
              hint={t('preferences.accountSizeHint')}
              error={accountError}
              onChange={(value) => {
                if (value === null) {
                  setAccountError(null)
                  void updatePreferences({ accountSize: null }).catch(() => undefined)
                } else if (!validatePreferenceNumber('accountSize', value)) {
                  setAccountError(t('preferences.accountSizeInvalid'))
                } else {
                  setAccountError(null)
                }
              }}
              onCommit={(value) => {
                if (value === null) {
                  setAccountError(null)
                  void updatePreferences({ accountSize: null }).catch(() => undefined)
                } else if (validatePreferenceNumber('accountSize', value)) {
                  setAccountError(null)
                  void updatePreferences({ accountSize: value }).catch(() => undefined)
                } else {
                  setAccountError(t('preferences.accountSizeInvalid'))
                }
              }}
            />
            <NumberField
              label={t('preferences.riskPerTrade')}
              unit="%"
              value={preferences.riskPercent}
              hint={t('preferences.riskPerTradeHint')}
              error={riskError}
              onChange={(value) => {
                if (value === null) {
                  setRiskError(null)
                  void updatePreferences({ riskPercent: null }).catch(() => undefined)
                } else if (!validatePreferenceNumber('riskPercent', value)) {
                  setRiskError(t('preferences.riskPercentInvalid'))
                } else {
                  setRiskError(null)
                }
              }}
              onCommit={(value) => {
                if (value === null) {
                  setRiskError(null)
                  void updatePreferences({ riskPercent: null }).catch(() => undefined)
                } else if (validatePreferenceNumber('riskPercent', value)) {
                  setRiskError(null)
                  void updatePreferences({ riskPercent: value }).catch(() => undefined)
                } else {
                  setRiskError(t('preferences.riskPercentInvalid'))
                }
              }}
            />
            <NumberField
              label={t('fields.leverage')}
              unit="×"
              value={preferences.leverage}
              onChange={(value) => {
                if (value !== null) {
                  updatePreferences({ leverage: clampPreference('leverage', value) })
                }
              }}
              min={PREFERENCE_LIMITS.leverage.min}
            />
            <NumberField
              label={t('fields.feePerSide')}
              unit="%"
              value={preferences.feePercent}
              onChange={(value) => {
                if (value !== null) {
                  updatePreferences({ feePercent: clampPreference('feePercent', value) })
                }
              }}
              min={PREFERENCE_LIMITS.feePercent.min}
            />
            <NumberField
              label={t('fields.maintenanceMargin')}
              unit="%"
              value={preferences.maintenanceMarginPercent}
              onChange={(value) => {
                if (value !== null) {
                  updatePreferences({
                    maintenanceMarginPercent: clampPreference('maintenanceMarginPercent', value),
                  })
                }
              }}
              min={PREFERENCE_LIMITS.maintenanceMarginPercent.min}
              max={PREFERENCE_LIMITS.maintenanceMarginPercent.max}
            />
            <ToggleField
              className="col-span-2 lg:col-span-1"
              label={t('preferences.feesInRisk')}
              hint={t('preferences.feesInRiskHint')}
              checked={preferences.feesInRisk}
              onChange={(checked) => updatePreferences({ feesInRisk: checked })}
            />
            <ToggleField
              className="col-span-2 lg:col-span-1"
              label={t('preferences.autoCloseByDefault')}
              hint={t('preferences.autoCloseByDefaultHint')}
              checked={preferences.autoCloseByDefault}
              onChange={(checked) => updatePreferences({ autoCloseByDefault: checked })}
            />
          </div>
        </Card>

        <Card title={t('preferences.display')}>
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
            <SelectField
              label={t('preferences.currency')}
              value={preferences.currency}
              options={currencyOptions}
              onChange={(value) => updatePreferences({ currency: value })}
              hint={t('preferences.currencyHint')}
            />
            <SelectField
              label={t('preferences.defaultStatsRange')}
              value={preferences.defaultTimeRange}
              options={TIME_RANGES.map((id) => ({ value: id, label: t(`timeRange.${id}`) }))}
              onChange={(value) => updatePreferences({ defaultTimeRange: value })}
            />
          </div>
        </Card>

        <MarketDataCard />

        <Card title={t('preferences.interface')}>
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
            <SelectField
              label={t('preferences.language')}
              value={locale}
              options={LOCALES.map((item) => ({ value: item.id, label: item.label }))}
              onChange={setLocale}
              hint={t('preferences.languageHint')}
            />
            {APP_PLATFORM === 'windows' ? (
              <SelectField
                label={t('preferences.windowsCloseBehavior')}
                value={preferences.windowsCloseBehavior}
                options={[
                  { value: 'unset', label: t('windowsClose.ask') },
                  { value: 'tray', label: t('windowsClose.hide') },
                  { value: 'quit', label: t('windowsClose.quit') },
                ]}
                onChange={(value) => updatePreferences({ windowsCloseBehavior: value })}
                hint={t('preferences.windowsCloseBehaviorHint')}
              />
            ) : null}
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
