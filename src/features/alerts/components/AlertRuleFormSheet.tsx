import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type {
  AlertPercentDirection,
  AlertPriceMode,
  AlertRepeat,
  PriceAlert,
} from '@/data/models/price'
import { createAlert, getAlert, updateAlert } from '@/data/repositories/alerts.repo'
import { getMarketApiKey, getPreferences } from '@/data/repositories/settings.repo'
import { useI18n } from '@/i18n/I18nContext'
import type { TranslationKey } from '@/i18n/types'
import { formatPrice } from '@/lib/format'
import { createMarketProviders } from '@/market/providers'
import { pickPreferredCandidate, type SymbolCandidate } from '@/market/symbols'
import { STALE_MS, priceKeyFor, type MarketProvider, type MarketRef } from '@/market/types'
import { usePrices } from '@/market/usePrices'
import { useSymbolCandidates } from '@/market/useSymbolCandidates'
import { Button } from '@/ui/components/Button'
import { DiscardChangesSheet } from '@/ui/components/DiscardChangesSheet'
import { Field } from '@/ui/components/Field'
import { NumberField } from '@/ui/components/NumberField'
import { SegmentedControl } from '@/ui/components/SegmentedControl'
import { SelectField } from '@/ui/components/SelectField'
import { Sheet } from '@/ui/components/Sheet'
import { SymbolPicker } from '@/ui/components/SymbolPicker'
import { TextField } from '@/ui/components/TextField'
import { focusNextFieldOnEnter } from '@/ui/components/enterNextField'
import {
  DEFAULT_COOLDOWN_MINUTES,
  alertSubmissionNow,
  toAlertDraft,
  validateAlertForm,
  type AlertFormValues,
} from '../logic/alertForm'

export interface AlertRuleFormSheetProps {
  alert: PriceAlert | null
  onClose: () => void
  onSaved?: () => void
  onDelete?: (alert: PriceAlert) => void
}

function candidateFromAlert(alert: PriceAlert): SymbolCandidate | null {
  if (alert.binanceSymbol === null && alert.coingeckoId === null) return null
  return {
    provider: alert.binanceSymbol !== null ? 'binance' : 'coingecko',
    priceId: alert.binanceSymbol ?? alert.coingeckoId ?? '',
    symbol: alert.symbol,
    name: null,
    quote: null,
    rank: null,
    binanceSymbol: alert.binanceSymbol,
    coingeckoId: alert.coingeckoId,
  }
}

function candidateKey(candidate: SymbolCandidate): string {
  return `${candidate.provider}:${candidate.priceId}`
}

async function saveAlert(alert: PriceAlert | null, values: AlertFormValues): Promise<void> {
  const draft = toAlertDraft(values, Date.now())
  if (alert === null) {
    await createAlert(draft)
    return
  }

  const fresh = await getAlert(alert.id)
  if (!fresh) {
    throw new Error('alert not found')
  }

  const mappingUnchanged =
    fresh.symbol.trim().toUpperCase() === draft.symbol &&
    fresh.binanceSymbol === draft.binanceSymbol &&
    fresh.coingeckoId === draft.coingeckoId

  await updateAlert(alert.id, {
    ...draft,
    enabled: fresh.enabled,
    armed: mappingUnchanged ? fresh.armed : draft.armed,
    lastPrice: mappingUnchanged ? fresh.lastPrice : draft.lastPrice,
    lastFiredAt: mappingUnchanged ? fresh.lastFiredAt : draft.lastFiredAt,
    referencePrice:
      mappingUnchanged &&
      draft.kind === 'percent' &&
      fresh.kind === 'percent' &&
      fresh.referencePrice !== null
        ? fresh.referencePrice
        : draft.referencePrice,
  })
}

export function AlertRuleFormSheet({ alert, onClose, onSaved, onDelete }: AlertRuleFormSheetProps) {
  const { t } = useI18n()
  const [kind, setKind] = useState<'price' | 'percent'>(alert?.kind ?? 'price')
  const [symbol, setSymbol] = useState(alert?.symbol ?? '')
  const [candidate, setCandidate] = useState<SymbolCandidate | null>(() =>
    alert ? candidateFromAlert(alert) : null,
  )
  const [mappingTouched, setMappingTouched] = useState(false)
  const [priceMode, setPriceMode] = useState<AlertPriceMode>(alert?.priceMode ?? 'above')
  const [level, setLevel] = useState<number | null>(alert?.level ?? null)
  const [rangeLow, setRangeLow] = useState<number | null>(alert?.rangeLow ?? null)
  const [rangeHigh, setRangeHigh] = useState<number | null>(alert?.rangeHigh ?? null)
  const [percent, setPercent] = useState<number | null>(alert?.percent ?? null)
  const [percentDirection, setPercentDirection] = useState<AlertPercentDirection>(
    alert?.percentDirection ?? 'up',
  )
  const [repeat, setRepeat] = useState<AlertRepeat>(alert?.repeat ?? 'once')
  const [cooldownMinutes, setCooldownMinutes] = useState<number | null>(
    alert?.cooldownMinutes ?? DEFAULT_COOLDOWN_MINUTES,
  )
  const [note, setNote] = useState(alert?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const initialRef = useRef({
    kind: alert?.kind ?? 'price',
    symbol: alert?.symbol ?? '',
    priceMode: alert?.priceMode ?? 'above',
    level: alert?.level ?? (null as number | null),
    rangeLow: alert?.rangeLow ?? (null as number | null),
    rangeHigh: alert?.rangeHigh ?? (null as number | null),
    percent: alert?.percent ?? (null as number | null),
    percentDirection: alert?.percentDirection ?? 'up',
    repeat: alert?.repeat ?? 'once',
    cooldownMinutes: alert?.cooldownMinutes ?? DEFAULT_COOLDOWN_MINUTES,
    note: alert?.note ?? '',
    binanceSymbol: alert?.binanceSymbol ?? (null as string | null),
    coingeckoId: alert?.coingeckoId ?? (null as string | null),
  })

  const normalizedSymbol = symbol.trim().toUpperCase()
  const apiKey = useLiveQuery(() => getMarketApiKey(), [])
  const preferences = useLiveQuery(() => getPreferences(), [])
  const providers = useMemo<MarketProvider[]>(() => createMarketProviders(apiKey ?? null), [apiKey])
  const { candidates, loading } = useSymbolCandidates(normalizedSymbol, providers)
  const preferred =
    preferences === undefined ? null : pickPreferredCandidate(candidates, preferences.priceProvider)
  const preferredCandidate =
    preferred !== null && (preferred.binanceSymbol !== null || preferred.coingeckoId !== null)
      ? preferred
      : null
  const selectedCandidate = mappingTouched ? candidate : (candidate ?? preferredCandidate)

  const priceRef = useMemo<MarketRef | null>(() => {
    if (selectedCandidate === null) return null
    if (selectedCandidate.binanceSymbol === null && selectedCandidate.coingeckoId === null) {
      return null
    }
    return {
      key: priceKeyFor({
        symbol: normalizedSymbol,
        binanceSymbol: selectedCandidate.binanceSymbol,
        coingeckoId: selectedCandidate.coingeckoId,
      }),
      symbol: normalizedSymbol,
      binanceSymbol: selectedCandidate.binanceSymbol,
      coingeckoId: selectedCandidate.coingeckoId,
    }
  }, [selectedCandidate, normalizedSymbol])

  const priceRefs = useMemo<MarketRef[]>(() => (priceRef ? [priceRef] : []), [priceRef])
  const { prices } = usePrices(priceRefs, 'detail')
  const quote = priceRef ? prices.get(priceRef.key) : undefined
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const currentPrice =
    quote !== undefined && quote.price > 0 && now - quote.fetchedAt < STALE_MS ? quote.price : null
  const symbolUnchanged = alert !== null && alert.symbol.trim().toUpperCase() === normalizedSymbol
  const mappingUnchanged =
    alert !== null &&
    alert.binanceSymbol === (selectedCandidate?.binanceSymbol ?? null) &&
    alert.coingeckoId === (selectedCandidate?.coingeckoId ?? null)
  const referencePrice =
    alert !== null &&
    alert.kind === 'percent' &&
    alert.referencePrice !== null &&
    symbolUnchanged &&
    mappingUnchanged
      ? alert.referencePrice
      : currentPrice
  const percentBelow100Error =
    kind === 'percent' &&
    percent !== null &&
    percent >= 100 &&
    (percentDirection === 'down' || percentDirection === 'both')
      ? t('alerts.form.validation.percentBelow100')
      : null

  const pickerCandidates = useMemo(() => {
    if (selectedCandidate === null) return candidates
    if (selectedCandidate.binanceSymbol === null && selectedCandidate.coingeckoId === null) {
      return candidates
    }
    return [
      selectedCandidate,
      ...candidates.filter((entry) => candidateKey(entry) !== candidateKey(selectedCandidate)),
    ]
  }, [selectedCandidate, candidates])

  function handleSymbolChange(next: string) {
    setError(null)
    if (next.trim().toUpperCase() !== normalizedSymbol) {
      setCandidate(null)
      setMappingTouched(false)
    }
    setSymbol(next)
  }

  function formValues(): AlertFormValues {
    const isPrice = kind === 'price'
    const isRange = isPrice && priceMode === 'range'
    return {
      kind,
      symbol,
      candidate: selectedCandidate,
      priceMode: isPrice ? priceMode : null,
      level: isPrice && !isRange ? level : null,
      rangeLow: isRange ? rangeLow : null,
      rangeHigh: isRange ? rangeHigh : null,
      percent: isPrice ? null : percent,
      percentDirection: isPrice ? null : percentDirection,
      repeat,
      cooldownMinutes: repeat === 'cooldown' ? (cooldownMinutes ?? 0) : DEFAULT_COOLDOWN_MINUTES,
      note,
      referencePrice: isPrice ? null : referencePrice,
    }
  }

  function hasUnsavedChanges(): boolean {
    const initial = initialRef.current
    const initialMappingEmpty = initial.binanceSymbol === null && initial.coingeckoId === null
    const mappingChanged =
      (selectedCandidate?.binanceSymbol ?? null) !== initial.binanceSymbol ||
      (selectedCandidate?.coingeckoId ?? null) !== initial.coingeckoId
    return (
      kind !== initial.kind ||
      symbol !== initial.symbol ||
      priceMode !== initial.priceMode ||
      level !== initial.level ||
      rangeLow !== initial.rangeLow ||
      rangeHigh !== initial.rangeHigh ||
      percent !== initial.percent ||
      percentDirection !== initial.percentDirection ||
      repeat !== initial.repeat ||
      cooldownMinutes !== initial.cooldownMinutes ||
      note !== initial.note ||
      (mappingChanged && (!initialMappingEmpty || mappingTouched))
    )
  }

  function requestClose() {
    if (saving) return
    if (hasUnsavedChanges()) {
      setConfirmDiscard(true)
      return
    }
    onClose()
  }

  function keepEditing() {
    setConfirmDiscard(false)
  }

  function discardAndClose() {
    setConfirmDiscard(false)
    onClose()
  }

  async function handleSave() {
    const submittedNow = alertSubmissionNow()
    const submittedReference =
      quote !== undefined && quote.price > 0 && submittedNow - quote.fetchedAt < STALE_MS
        ? quote.price
        : null
    const storedReference =
      alert !== null &&
      alert.kind === 'percent' &&
      alert.referencePrice !== null &&
      symbolUnchanged &&
      mappingUnchanged
        ? alert.referencePrice
        : null
    const values = {
      ...formValues(),
      referencePrice: kind === 'percent' ? (storedReference ?? submittedReference) : null,
    }
    const validationKey = validateAlertForm(values, submittedNow)
    if (validationKey !== null) {
      setError(t(validationKey as TranslationKey))
      return
    }

    setSaving(true)
    try {
      await saveAlert(alert, values)
      onSaved?.()
      onClose()
    } catch {
      setError(t('alerts.form.saveFailed'))
      setSaving(false)
    }
  }

  const symbolHint =
    normalizedSymbol !== '' && !loading && candidates.length === 0
      ? t('symbolPicker.empty')
      : undefined

  return (
    <>
      <Sheet
        open
        onClose={requestClose}
        title={
          alert
            ? t('alerts.form.editTitle', { symbol: alert.symbol })
            : t('alerts.form.createTitle')
        }
        footer={
          <>
            <Button variant="text" onClick={requestClose} disabled={saving}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => void handleSave()}
              disabled={saving || (kind === 'percent' && referencePrice === null)}
            >
              {alert ? t('common.saveChanges') : t('alerts.form.create')}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3" onKeyDown={focusNextFieldOnEnter}>
          <Field label={t('alerts.form.kind')} className="col-span-2 sm:col-span-3">
            <SegmentedControl
              value={kind}
              options={[
                { value: 'price', label: t('alerts.form.kindPrice') },
                { value: 'percent', label: t('alerts.form.kindPercent') },
              ]}
              onChange={(next) => {
                setKind(next)
                setError(null)
              }}
              ariaLabel={t('alerts.form.kind')}
            />
          </Field>

          <TextField
            label={t('alerts.form.symbol')}
            value={symbol}
            onChange={handleSymbolChange}
            placeholder={t('alerts.form.symbolPlaceholder')}
            hint={symbolHint}
            className="col-span-2 sm:col-span-1"
          />

          {!loading && pickerCandidates.length > 0 ? (
            <div className="col-span-2">
              <SymbolPicker
                label={t('alerts.form.symbolMapping')}
                candidates={pickerCandidates}
                value={selectedCandidate}
                onChange={(next) => {
                  setMappingTouched(true)
                  setCandidate(next)
                  setError(null)
                }}
              />
            </div>
          ) : null}

          {kind === 'price' ? (
            <>
              <SelectField
                label={t('alerts.form.priceMode')}
                value={priceMode}
                options={[
                  { value: 'above', label: t('alerts.form.modes.above') },
                  { value: 'below', label: t('alerts.form.modes.below') },
                  { value: 'crossing', label: t('alerts.form.modes.crossing') },
                  { value: 'range', label: t('alerts.form.modes.range') },
                ]}
                onChange={(value) => {
                  setPriceMode(value)
                  setError(null)
                }}
              />
              {priceMode === 'range' ? (
                <>
                  <NumberField
                    label={t('alerts.form.rangeLow')}
                    value={rangeLow}
                    onChange={(value) => {
                      setRangeLow(value)
                      setError(null)
                    }}
                    min={0}
                  />
                  <NumberField
                    label={t('alerts.form.rangeHigh')}
                    value={rangeHigh}
                    onChange={(value) => {
                      setRangeHigh(value)
                      setError(null)
                    }}
                    min={0}
                  />
                </>
              ) : (
                <NumberField
                  label={t('alerts.form.level')}
                  value={level}
                  onChange={(value) => {
                    setLevel(value)
                    setError(null)
                  }}
                  min={0}
                />
              )}
            </>
          ) : (
            <>
              <SelectField
                label={t('alerts.form.percentDirection')}
                value={percentDirection}
                options={[
                  { value: 'up', label: t('alerts.form.directions.up') },
                  { value: 'down', label: t('alerts.form.directions.down') },
                  { value: 'both', label: t('alerts.form.directions.both') },
                ]}
                onChange={(value) => {
                  setPercentDirection(value)
                  setError(null)
                }}
              />
              <NumberField
                label={t('alerts.form.percent')}
                value={percent}
                onChange={(value) => {
                  setPercent(value)
                  setError(null)
                }}
                min={0}
                unit="%"
                error={percentBelow100Error}
              />
            </>
          )}

          <Field label={t('alerts.form.repeat')} className="col-span-2 sm:col-span-3">
            <SegmentedControl
              value={repeat}
              options={[
                { value: 'once', label: t('alerts.form.repeats.once') },
                { value: 'cross-back', label: t('alerts.form.repeats.crossBack') },
                { value: 'cooldown', label: t('alerts.form.repeats.cooldown') },
              ]}
              onChange={(value) => {
                setRepeat(value)
                setError(null)
              }}
              ariaLabel={t('alerts.form.repeat')}
            />
          </Field>

          {repeat === 'cooldown' ? (
            <NumberField
              label={t('alerts.form.cooldown')}
              value={cooldownMinutes}
              onChange={(value) => {
                setCooldownMinutes(value)
                setError(null)
              }}
              min={15}
              max={1440}
              hint={t('alerts.form.cooldownHint')}
            />
          ) : null}

          <TextField
            label={t('alerts.form.note')}
            value={note}
            onChange={(value) => {
              setNote(value)
              setError(null)
            }}
            className="col-span-2 sm:col-span-3"
          />
        </div>

        {kind === 'percent' && referencePrice === null ? (
          <p role="status" className="mt-3 text-xs text-on-surface-variant">
            {t('alerts.form.priceUnavailable')}
          </p>
        ) : kind === 'percent' && referencePrice !== null ? (
          <p className="mt-3 text-xs text-on-surface-variant">
            {t('alerts.form.referenceHint', { price: formatPrice(referencePrice) })}
          </p>
        ) : kind === 'price' && currentPrice !== null ? (
          <p className="mt-3 text-xs text-on-surface-variant">
            {t('alerts.form.currentPriceHint', { price: formatPrice(currentPrice) })}
          </p>
        ) : null}

        {error && error !== percentBelow100Error ? (
          <p role="alert" className="mt-3 text-xs text-error">
            {error}
          </p>
        ) : null}

        {alert && onDelete ? (
          <section
            aria-labelledby="alert-delete-title"
            className="mt-5 border-t border-outline-variant/60 pt-4"
          >
            <h3 id="alert-delete-title" className="text-sm font-semibold text-error">
              {t('alerts.form.deleteSection')}
            </h3>
            <p className="mt-1 text-xs text-on-surface-variant">{t('alerts.form.deleteHint')}</p>
            <Button
              variant="danger"
              className="mt-3"
              onClick={() => onDelete(alert)}
              disabled={saving}
            >
              {t('common.delete')}
            </Button>
          </section>
        ) : null}
      </Sheet>
      <DiscardChangesSheet
        open={confirmDiscard}
        onKeepEditing={keepEditing}
        onDiscard={discardAndClose}
      />
    </>
  )
}
