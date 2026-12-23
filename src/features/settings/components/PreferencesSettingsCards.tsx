import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { MARKET_IDS } from '@/data/models/market'
import {
  PREFERENCE_LIMITS,
  validatePreferenceNumber,
  type BoundedPreference,
} from '@/data/models/settings'
import { getMarketApiKey, setMarketApiKey } from '@/data/repositories/settings.repo'
import { AlertNotificationsContent } from '@/features/alerts/components/AlertNotificationsCard'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import { LOCALES } from '@/i18n/locales'
import { CURRENCIES, currencySymbol } from '@/lib/currency'
import { TIME_RANGES } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { clamp } from '@/lib/money'
import { APP_PLATFORM } from '@/lib/version'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { NumberField } from '@/ui/components/NumberField'
import { SelectField } from '@/ui/components/SelectField'
import { TextField } from '@/ui/components/TextField'
import { ToggleField } from '@/ui/components/ToggleField'
import { focusNextFieldOnEnter } from '@/ui/components/enterNextField'

function clampPreference(key: BoundedPreference, value: number): number {
  const limits = PREFERENCE_LIMITS[key]
  return clamp(value, limits.min, limits.max)
}

function MarketKeyField({
  storedKey,
  trackWrite,
}: {
  storedKey: string | null | undefined
  trackWrite: (write: () => Promise<void>, failureMessage?: string) => Promise<void>
}) {
  const { t } = useI18n()
  const [value, setValue] = useState(storedKey ?? '')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'alert'; text: string } | null>(null)
  const lastStoredRef = useRef<string | null | undefined>(storedKey)
  const lastSavedRef = useRef(storedKey ?? '')
  const queueRef = useRef<Promise<void>>(Promise.resolve())
  const pendingRef = useRef(0)
  const editedRef = useRef(false)
  const editVersionRef = useRef(0)

  useEffect(() => {
    if (storedKey === undefined || storedKey === lastStoredRef.current) return
    lastStoredRef.current = storedKey
    lastSavedRef.current = storedKey ?? ''
    if (!editedRef.current) setValue(storedKey ?? '')
  }, [storedKey])

  function enqueueSave(raw: string): Promise<boolean> {
    const versionAtRequest = editVersionRef.current
    pendingRef.current += 1
    setBusy(true)
    const execute = queueRef.current.then(async () => {
      const next = raw.trim()
      if (next === lastSavedRef.current) return
      setFeedback(null)
      await setMarketApiKey(next === '' ? null : next)
      lastSavedRef.current = next
      lastStoredRef.current = next === '' ? null : next
      if (editVersionRef.current === versionAtRequest) editedRef.current = false
      setFeedback({ tone: 'ok', text: t('preferences.keySaved') })
    })
    queueRef.current = execute.then(
      () => undefined,
      () => undefined,
    )
    return trackWrite(async () => {
      await execute
    }, t('preferences.keySaveFailed'))
      .then(
        () => true,
        () => false,
      )
      .finally(() => {
        pendingRef.current -= 1
        if (pendingRef.current === 0) setBusy(false)
      })
  }

  async function saveKey(raw: string): Promise<boolean> {
    return enqueueSave(raw)
  }

  async function clearKey() {
    const versionAtClear = editVersionRef.current
    if (await enqueueSave('')) {
      if (editVersionRef.current === versionAtClear) setValue('')
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={t('preferences.coingeckoKey')}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(next) => {
          editVersionRef.current += 1
          editedRef.current = true
          setValue(next)
        }}
        onBlur={() => void saveKey(value)}
        hint={t('preferences.coingeckoKeyHint')}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outlined" onClick={() => void saveKey(value)} disabled={busy}>
          {t('preferences.saveKey')}
        </Button>
        <Button size="sm" variant="outlined" onClick={() => setVisible((current) => !current)}>
          {visible ? t('preferences.hideKey') : t('preferences.showKey')}
        </Button>
        <Button size="sm" variant="text" onClick={() => void clearKey()}>
          {t('preferences.clearKey')}
        </Button>
      </div>
      {feedback ? (
        <p
          role={feedback.tone === 'alert' ? 'alert' : 'status'}
          className={
            feedback.tone === 'alert' ? 'text-xs text-error' : 'text-xs text-on-surface-variant'
          }
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  )
}

export interface PreferencesSettingsCardsProps {
  showWindowsCloseBehavior?: boolean
  onValidityChange?: (valid: boolean) => void
  onSaveStateChange?: (state: { pending: boolean; error: string | null }) => void
  externalSaveError?: string | null
  className?: string
}

export function PreferencesSettingsCards({
  showWindowsCloseBehavior = APP_PLATFORM === 'windows',
  onValidityChange,
  onSaveStateChange,
  externalSaveError,
  className,
}: PreferencesSettingsCardsProps) {
  const { preferences, updatePreferences } = usePreferences()
  const { t, locale, setLocale } = useI18n()
  const storedKey = useLiveQuery(() => getMarketApiKey(), [])
  const [accountError, setAccountError] = useState<string | null>(null)
  const [accountParseError, setAccountParseError] = useState<string | null>(null)
  const [riskError, setRiskError] = useState<string | null>(null)
  const [riskParseError, setRiskParseError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(externalSaveError ?? null)
  const saveErrorRef = useRef<string | null>(externalSaveError ?? null)
  const pendingWriteCountRef = useRef(0)
  const writeSeqRef = useRef(0)
  const onSaveStateChangeRef = useRef(onSaveStateChange)

  if (externalSaveError !== undefined && externalSaveError !== saveErrorRef.current) {
    saveErrorRef.current = externalSaveError
    setSaveError(externalSaveError)
  }

  useEffect(() => {
    onSaveStateChangeRef.current = onSaveStateChange
  })

  useEffect(() => {
    onValidityChange?.(
      accountError === null &&
        accountParseError === null &&
        riskError === null &&
        riskParseError === null,
    )
  }, [accountError, accountParseError, riskError, riskParseError, onValidityChange])

  function applySaveError(next: string | null) {
    saveErrorRef.current = next
    setSaveError(next)
  }

  function notifySaveState() {
    onSaveStateChangeRef.current?.({
      pending: pendingWriteCountRef.current > 0,
      error: saveErrorRef.current,
    })
  }

  function settleWrite(seq: number, failureMessage: string | null) {
    if (seq === writeSeqRef.current) applySaveError(failureMessage)
    pendingWriteCountRef.current = Math.max(0, pendingWriteCountRef.current - 1)
    notifySaveState()
  }

  function trackWrite(
    write: () => Promise<void>,
    failureMessage: string = t('preferences.saveFailed'),
  ): Promise<void> {
    const seq = writeSeqRef.current + 1
    writeSeqRef.current = seq
    applySaveError(null)
    pendingWriteCountRef.current += 1
    notifySaveState()
    return Promise.resolve()
      .then(write)
      .then(
        () => settleWrite(seq, null),
        (error: unknown) => {
          settleWrite(seq, failureMessage)
          throw error
        },
      )
  }

  function persist(patch: Parameters<typeof updatePreferences>[0]) {
    trackWrite(() => updatePreferences(patch)).catch(() => undefined)
  }

  const currencyOptions = useMemo(() => {
    const options = CURRENCIES.map((currency) => ({
      value: currency.code,
      label: `${currency.code} · ${currency.symbol}`,
    }))
    if (CURRENCIES.some((currency) => currency.code === preferences.currency)) return options
    return [{ value: preferences.currency, label: preferences.currency }, ...options]
  }, [preferences.currency])

  return (
    <div className={cn('flex flex-col gap-4', className)} onKeyDown={focusNextFieldOnEnter}>
      {saveError ? (
        <p role="alert" className="text-xs text-error">
          {saveError}
        </p>
      ) : null}

      <Card title={t('preferences.tradingDefaults')}>
        <div className="grid grid-cols-2 gap-4 p-4 lg:grid-cols-3">
          <SelectField
            label={t('preferences.defaultMarket')}
            value={preferences.defaultMarket}
            options={MARKET_IDS.map((id) => ({ value: id, label: t(`markets.${id}`) }))}
            onChange={(value) => persist({ defaultMarket: value })}
            hint={t('preferences.defaultMarketHint')}
            className="col-span-2 lg:col-span-1"
          />
          <NumberField
            label={t('fields.accountSize')}
            unit={currencySymbol(preferences.currency)}
            value={preferences.accountSize}
            hint={t('preferences.accountSizeHint')}
            error={accountError ?? accountParseError}
            onChange={(value) => {
              if (value === null) return
              if (!validatePreferenceNumber('accountSize', value)) {
                setAccountError(t('preferences.accountSizeInvalid'))
              } else {
                setAccountError(null)
              }
            }}
            onParseStateChange={(state) => {
              setAccountParseError(state === 'invalid' ? t('preferences.accountSizeInvalid') : null)
              if (state === 'empty') setAccountError(null)
            }}
            onInvalidBlurRestore={() => {
              setAccountError(null)
              setAccountParseError(null)
            }}
            onCommit={(value) => {
              if (value === null) {
                setAccountError(null)
                persist({ accountSize: null })
              } else if (validatePreferenceNumber('accountSize', value)) {
                setAccountError(null)
                persist({ accountSize: value })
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
            error={riskError ?? riskParseError}
            onChange={(value) => {
              if (value === null) return
              if (!validatePreferenceNumber('riskPercent', value)) {
                setRiskError(t('preferences.riskPercentInvalid'))
              } else {
                setRiskError(null)
              }
            }}
            onParseStateChange={(state) => {
              setRiskParseError(state === 'invalid' ? t('preferences.riskPercentInvalid') : null)
              if (state === 'empty') setRiskError(null)
            }}
            onInvalidBlurRestore={() => {
              setRiskError(null)
              setRiskParseError(null)
            }}
            onCommit={(value) => {
              if (value === null) {
                setRiskError(null)
                persist({ riskPercent: null })
              } else if (validatePreferenceNumber('riskPercent', value)) {
                setRiskError(null)
                persist({ riskPercent: value })
              } else {
                setRiskError(t('preferences.riskPercentInvalid'))
              }
            }}
          />
          <NumberField
            allowEmpty={false}
            label={t('fields.leverage')}
            unit="×"
            value={preferences.leverage}
            onChange={() => undefined}
            onCommit={(value) => {
              if (value !== null) {
                persist({ leverage: clampPreference('leverage', value) })
              }
            }}
            min={PREFERENCE_LIMITS.leverage.min}
          />
          <NumberField
            allowEmpty={false}
            label={t('fields.feePerSide')}
            unit="%"
            value={preferences.feePercent}
            onChange={() => undefined}
            onCommit={(value) => {
              if (value !== null) {
                persist({ feePercent: clampPreference('feePercent', value) })
              }
            }}
            min={PREFERENCE_LIMITS.feePercent.min}
          />
          <NumberField
            allowEmpty={false}
            label={t('fields.maintenanceMargin')}
            unit="%"
            value={preferences.maintenanceMarginPercent}
            onChange={() => undefined}
            onCommit={(value) => {
              if (value !== null) {
                persist({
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
            onChange={(checked) => persist({ feesInRisk: checked })}
          />
          <ToggleField
            className="col-span-2 lg:col-span-1"
            label={t('preferences.autoCloseByDefault')}
            hint={t('preferences.autoCloseByDefaultHint')}
            checked={preferences.autoCloseByDefault}
            onChange={(checked) => persist({ autoCloseByDefault: checked })}
          />
        </div>
      </Card>

      <Card title={t('preferences.display')}>
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
          <SelectField
            label={t('preferences.currency')}
            value={preferences.currency}
            options={currencyOptions}
            onChange={(value) => persist({ currency: value })}
            hint={t('preferences.currencyHint')}
          />
          <SelectField
            label={t('preferences.defaultStatsRange')}
            value={preferences.defaultTimeRange}
            options={TIME_RANGES.map((id) => ({ value: id, label: t(`timeRange.${id}`) }))}
            onChange={(value) => persist({ defaultTimeRange: value })}
          />
          <ToggleField
            className="sm:col-span-2"
            label={t('preferences.simplifiedNumbers')}
            hint={t('preferences.simplifiedNumbersHint')}
            checked={preferences.simplifiedNumbers}
            onChange={(checked) => persist({ simplifiedNumbers: checked })}
          />
        </div>
      </Card>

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
            onChange={(value) => persist({ priceProvider: value })}
            hint={t('preferences.priceProviderHint')}
          />
          <AlertNotificationsContent className="min-w-0" />
          <div className="sm:col-span-2 lg:col-span-3">
            <MarketKeyField storedKey={storedKey} trackWrite={trackWrite} />
          </div>
        </div>
      </Card>

      <Card title={t('preferences.interface')}>
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
          <SelectField
            label={t('preferences.language')}
            value={locale}
            options={LOCALES.map((item) => ({ value: item.id, label: item.label }))}
            onChange={(value) => {
              trackWrite(() => setLocale(value)).catch(() => undefined)
            }}
            hint={t('preferences.languageHint')}
          />
          {showWindowsCloseBehavior ? (
            <SelectField
              label={t('preferences.windowsCloseBehavior')}
              value={preferences.windowsCloseBehavior}
              options={[
                { value: 'unset', label: t('windowsClose.ask') },
                { value: 'tray', label: t('windowsClose.hide') },
                { value: 'quit', label: t('windowsClose.quit') },
              ]}
              onChange={(value) => persist({ windowsCloseBehavior: value })}
              hint={t('preferences.windowsCloseBehaviorHint')}
            />
          ) : null}
        </div>
      </Card>
    </div>
  )
}
