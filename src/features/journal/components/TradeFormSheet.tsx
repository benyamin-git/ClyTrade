import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Direction } from '@/calculations/types'
import { MARKET_IDS, type Market } from '@/data/models/market'
import type { PriceProviderChoice } from '@/data/models/price'
import type { Trade, TradeDraft } from '@/data/models/trade'
import { getMarketApiKey } from '@/data/repositories/settings.repo'
import { createTrade, updateTradeFromForm } from '@/data/repositories/trades.repo'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import {
  endOfDay,
  formatTime,
  fromDateInputValue,
  mergeDateInputWithTime,
  toDateInputValue,
} from '@/lib/dates'
import { formatPrice } from '@/lib/format'
import { createMarketProviders } from '@/market/providers'
import { pickPreferredCandidate, type SymbolCandidate } from '@/market/symbols'
import { STALE_MS, priceKeyFor, type MarketProvider, type MarketRef } from '@/market/types'
import { usePrices } from '@/market/usePrices'
import { useSymbolCandidates } from '@/market/useSymbolCandidates'
import { Button } from '@/ui/components/Button'
import { DateField } from '@/ui/components/DateField'
import { DiscardChangesSheet } from '@/ui/components/DiscardChangesSheet'
import { NumberField } from '@/ui/components/NumberField'
import { SegmentedControl } from '@/ui/components/SegmentedControl'
import { SelectField } from '@/ui/components/SelectField'
import { Sheet } from '@/ui/components/Sheet'
import { SymbolPicker } from '@/ui/components/SymbolPicker'
import { TextAreaField } from '@/ui/components/TextAreaField'
import { TextField } from '@/ui/components/TextField'
import { ToggleField } from '@/ui/components/ToggleField'
import { focusNextFieldOnEnter } from '@/ui/components/enterNextField'

type FieldErrorKey = 'exitPrice' | 'stopPrice' | 'targetPrice' | 'openedAt' | 'closedAt'
type FieldErrors = Partial<Record<FieldErrorKey, string>>

function normalizeTags(input: string): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of input.split(/[,،]/)) {
    const tag = raw.trim()
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(tag)
  }
  return result
}

export interface TradeFormSheetProps {
  trade: Trade | null
  onClose: () => void
  onSaved?: () => void
}

interface TradeSymbolMappingProps {
  symbol: string
  providers: readonly MarketProvider[]
  providerChoice: PriceProviderChoice
  binanceSymbol: string | null
  coingeckoId: string | null
  autoSelect: boolean
  onSelect: (candidate: SymbolCandidate | null, automatic?: boolean) => void
}

function todayValue(): string {
  return toDateInputValue(new Date())
}

function isFreshPrice(fetchedAt: number): boolean {
  return Date.now() - fetchedAt < STALE_MS
}

function mappingKey(
  symbol: string,
  binanceSymbol: string | null,
  coingeckoId: string | null,
): string {
  return `${symbol}|${binanceSymbol ?? ''}|${coingeckoId ?? ''}`
}

function findSelectedCandidate(
  candidates: readonly SymbolCandidate[],
  binanceSymbol: string | null,
  coingeckoId: string | null,
): SymbolCandidate | null {
  const exact = candidates.find(
    (candidate) =>
      candidate.binanceSymbol === binanceSymbol && candidate.coingeckoId === coingeckoId,
  )
  if (exact) return exact

  if (coingeckoId !== null) {
    const byCoin =
      candidates.find(
        (candidate) => candidate.provider === 'coingecko' && candidate.coingeckoId === coingeckoId,
      ) ?? candidates.find((candidate) => candidate.coingeckoId === coingeckoId)
    if (byCoin) return byCoin
  }

  if (binanceSymbol !== null) {
    return candidates.find((candidate) => candidate.binanceSymbol === binanceSymbol) ?? null
  }

  return null
}

function TradeSymbolMapping({
  symbol,
  providers,
  providerChoice,
  binanceSymbol,
  coingeckoId,
  autoSelect,
  onSelect,
}: TradeSymbolMappingProps) {
  const { t } = useI18n()
  const { candidates, loading } = useSymbolCandidates(symbol, providers)
  const preferred = pickPreferredCandidate(candidates, providerChoice)
  const hasMapping = binanceSymbol !== null || coingeckoId !== null
  const touchedRef = useRef(false)

  useEffect(() => {
    if (!autoSelect || touchedRef.current) return
    if (preferred === null || hasMapping) return
    if (preferred.binanceSymbol === null && preferred.coingeckoId === null) return
    onSelect(preferred, true)
  }, [autoSelect, preferred, hasMapping, onSelect])

  if (loading) return null
  if (!hasMapping && candidates.length === 0) {
    return (
      <p role="status" className="text-xs text-on-surface-variant">
        {t('journal.priceUnavailable')}
      </p>
    )
  }
  if (candidates.length === 0) return null

  return (
    <SymbolPicker
      label={t('journal.symbolMapping')}
      candidates={candidates}
      value={findSelectedCandidate(candidates, binanceSymbol, coingeckoId)}
      onChange={(candidate) => {
        touchedRef.current = true
        onSelect(candidate)
      }}
    />
  )
}

export function TradeFormSheet({ trade, onClose, onSaved }: TradeFormSheetProps) {
  const { preferences } = usePreferences()
  const { t } = useI18n()
  const [symbol, setSymbol] = useState(trade?.symbol ?? '')
  const [market, setMarket] = useState<Market>(trade?.market ?? preferences.defaultMarket)
  const [direction, setDirection] = useState<Direction>(trade?.direction ?? 'long')
  const [entryPrice, setEntryPrice] = useState<number | null>(trade?.entryPrice ?? null)
  const [exitPrice, setExitPrice] = useState<number | null>(trade?.exitPrice ?? null)
  const [size, setSize] = useState<number | null>(trade?.size ?? null)
  const [leverage, setLeverage] = useState<number | null>(trade?.leverage ?? preferences.leverage)
  const [stopPrice, setStopPrice] = useState<number | null>(trade?.stopPrice ?? null)
  const [targetPrice, setTargetPrice] = useState<number | null>(trade?.targetPrice ?? null)
  const [fees, setFees] = useState<number | null>(trade?.fees ?? 0)
  const [autoClose, setAutoClose] = useState(
    trade ? trade.autoClose : preferences.autoCloseByDefault,
  )
  const [binanceSymbol, setBinanceSymbol] = useState<string | null>(trade?.binanceSymbol ?? null)
  const [coingeckoId, setCoingeckoId] = useState<string | null>(trade?.coingeckoId ?? null)
  const [mappingOptOut, setMappingOptOut] = useState(trade?.mappingOptOut === true)
  const [openedAt, setOpenedAt] = useState(
    trade ? toDateInputValue(new Date(trade.openedAt)) : todayValue(),
  )
  const [closedAt, setClosedAt] = useState(
    trade?.closedAt ? toDateInputValue(new Date(trade.closedAt)) : '',
  )
  const [strategy, setStrategy] = useState(trade?.strategy ?? '')
  const [notes, setNotes] = useState(trade?.notes ?? '')
  const [tags, setTags] = useState(trade?.tags.join(', ') ?? '')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const initialRef = useRef({
    symbol: trade?.symbol ?? '',
    market: trade?.market ?? preferences.defaultMarket,
    direction: trade?.direction ?? 'long',
    entryPrice: trade?.entryPrice ?? (null as number | null),
    exitPrice: trade?.exitPrice ?? (null as number | null),
    size: trade?.size ?? (null as number | null),
    leverage: trade?.leverage ?? preferences.leverage,
    stopPrice: trade?.stopPrice ?? (null as number | null),
    targetPrice: trade?.targetPrice ?? (null as number | null),
    fees: trade?.fees ?? 0,
    autoClose: trade ? trade.autoClose : preferences.autoCloseByDefault,
    binanceSymbol: trade?.binanceSymbol ?? (null as string | null),
    coingeckoId: trade?.coingeckoId ?? (null as string | null),
    mappingOptOut: trade?.mappingOptOut === true,
    openedAt: trade ? toDateInputValue(new Date(trade.openedAt)) : todayValue(),
    closedAt: trade?.closedAt ? toDateInputValue(new Date(trade.closedAt)) : '',
    strategy: trade?.strategy ?? '',
    notes: trade?.notes ?? '',
    tags: trade?.tags.join(', ') ?? '',
  })

  const normalizedSymbol = symbol.trim().toUpperCase()
  const [mappingSymbol, setMappingSymbol] = useState(normalizedSymbol)
  const mappingIsCurrent = mappingSymbol === normalizedSymbol
  const isCrypto = market === 'crypto'
  const effectiveBinanceSymbol = isCrypto && mappingIsCurrent ? binanceSymbol : null
  const effectiveCoingeckoId = isCrypto && mappingIsCurrent ? coingeckoId : null
  const selectionKey = mappingKey(normalizedSymbol, effectiveBinanceSymbol, effectiveCoingeckoId)
  const autoCloseReason =
    trade?.isSample === true
      ? t('journal.autoCloseUnavailableSample')
      : !isCrypto
        ? t('journal.autoCloseUnavailableCrypto')
        : exitPrice !== null
          ? t('journal.autoCloseUnavailableClosed')
          : effectiveBinanceSymbol === null && effectiveCoingeckoId === null
            ? t('journal.autoCloseUnavailableMapping')
            : stopPrice === null && targetPrice === null
              ? t('journal.autoCloseUnavailableLevels')
              : null
  const autoCloseEligible = autoCloseReason === null

  function clearFieldError(key: FieldErrorKey) {
    setFieldErrors((current) => {
      if (current[key] === undefined) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  const entryPriceTouchedRef = useRef(false)
  const mappingTouchedRef = useRef(false)
  const prefilledRef = useRef<{ price: number; selectionKey: string } | null>(null)

  const clearPrefilledPrice = useCallback((nextSelectionKey: string) => {
    const prefilled = prefilledRef.current
    if (prefilled === null || prefilled.selectionKey === nextSelectionKey) return
    if (entryPriceTouchedRef.current) return
    prefilledRef.current = null
    setEntryPrice((value) => (value === prefilled.price ? null : value))
  }, [])

  const apiKey = useLiveQuery(() => getMarketApiKey(), [])
  const providers = useMemo(() => createMarketProviders(apiKey ?? null), [apiKey])

  const priceRefs = useMemo<MarketRef[]>(() => {
    if (!isCrypto || normalizedSymbol === '') return []
    if (effectiveBinanceSymbol === null && effectiveCoingeckoId === null) return []
    return [
      {
        key: priceKeyFor({
          symbol: normalizedSymbol,
          binanceSymbol: effectiveBinanceSymbol,
          coingeckoId: effectiveCoingeckoId,
        }),
        symbol: normalizedSymbol,
        binanceSymbol: effectiveBinanceSymbol,
        coingeckoId: effectiveCoingeckoId,
      },
    ]
  }, [isCrypto, normalizedSymbol, effectiveBinanceSymbol, effectiveCoingeckoId])

  const { prices } = usePrices(priceRefs, 'detail')
  const priceRef = priceRefs[0]
  const currentQuote = priceRef ? prices.get(priceRef.key) : undefined
  const currentPriceHint =
    currentQuote === undefined
      ? undefined
      : isFreshPrice(currentQuote.fetchedAt)
        ? t('journal.currentPriceHint', { price: formatPrice(currentQuote.price) })
        : t('journal.currentPriceStaleHint', {
            price: formatPrice(currentQuote.price),
            time: formatTime(currentQuote.fetchedAt),
          })

  const handleSelectMapping = useCallback(
    (candidate: SymbolCandidate | null, automatic = false) => {
      const nextBinanceSymbol = candidate?.binanceSymbol ?? null
      const nextCoingeckoId = candidate?.coingeckoId ?? null
      if (!automatic) mappingTouchedRef.current = true
      if (automatic) {
        if (candidate !== null) setMappingOptOut(false)
      } else {
        setMappingOptOut(candidate === null)
      }
      clearPrefilledPrice(mappingKey(normalizedSymbol, nextBinanceSymbol, nextCoingeckoId))
      setError(null)
      setMappingSymbol(normalizedSymbol)
      setBinanceSymbol(nextBinanceSymbol)
      setCoingeckoId(nextCoingeckoId)
      if (candidate !== null && market === 'unspecified') {
        setMarket('crypto')
      }
    },
    [normalizedSymbol, clearPrefilledPrice, market],
  )

  function handleSymbolChange(next: string) {
    setError(null)
    const nextNormalized = next.trim().toUpperCase()
    if (nextNormalized !== normalizedSymbol) {
      clearPrefilledPrice(mappingKey(nextNormalized, null, null))
      setMappingOptOut(false)
    }
    setSymbol(next)
  }

  function handleMarketChange(next: Market) {
    setError(null)
    if (next !== 'crypto') {
      clearPrefilledPrice(mappingKey(normalizedSymbol, null, null))
      setMappingOptOut(false)
    }
    setMarket(next)
  }

  useEffect(() => {
    if (trade !== null) return
    if (entryPriceTouchedRef.current || entryPrice !== null) return
    if (currentQuote === undefined) return
    if (!isFreshPrice(currentQuote.fetchedAt)) return

    const price = currentQuote.price
    const key = selectionKey
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled || entryPriceTouchedRef.current || prefilledRef.current !== null) return
      prefilledRef.current = { price, selectionKey: key }
      initialRef.current.entryPrice = price
      setEntryPrice(price)
    })

    return () => {
      cancelled = true
    }
  }, [trade, currentQuote, entryPrice, selectionKey])

  function hasUnsavedChanges(): boolean {
    const initial = initialRef.current
    const initialMappingEmpty = initial.binanceSymbol === null && initial.coingeckoId === null
    const mappingChanged =
      effectiveBinanceSymbol !== initial.binanceSymbol ||
      effectiveCoingeckoId !== initial.coingeckoId
    return (
      symbol !== initial.symbol ||
      market !== initial.market ||
      direction !== initial.direction ||
      entryPrice !== initial.entryPrice ||
      exitPrice !== initial.exitPrice ||
      size !== initial.size ||
      leverage !== initial.leverage ||
      stopPrice !== initial.stopPrice ||
      targetPrice !== initial.targetPrice ||
      fees !== initial.fees ||
      autoClose !== initial.autoClose ||
      mappingOptOut !== initial.mappingOptOut ||
      (mappingChanged && (!initialMappingEmpty || mappingTouchedRef.current)) ||
      openedAt !== initial.openedAt ||
      closedAt !== initial.closedAt ||
      strategy !== initial.strategy ||
      notes !== initial.notes ||
      tags !== initial.tags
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
    const trimmedSymbol = symbol.trim().toUpperCase()
    if (trimmedSymbol === '') return setError(t('journal.validation.symbolRequired'))
    if (trimmedSymbol.length > 64) return setError(t('journal.validation.symbolTooLong'))
    if (entryPrice === null || entryPrice <= 0)
      return setError(t('journal.validation.entryPricePositive'))
    if (size === null || size <= 0) return setError(t('journal.validation.sizePositive'))
    if (leverage === null || leverage < 1) return setError(t('journal.validation.leverageMin'))
    if (fees !== null && fees < 0) return setError(t('journal.validation.feesNegative'))

    const trimmedStrategy = strategy.trim()
    const trimmedNotes = notes.trim()
    const tagList = normalizeTags(tags)
    if (trimmedStrategy.length > 2000) return setError(t('journal.validation.strategyTooLong'))
    if (trimmedNotes.length > 10_000) return setError(t('journal.validation.notesTooLong'))
    if (tagList.some((tag) => tag.length > 64)) {
      return setError(t('journal.validation.tagTooLong'))
    }
    if (tagList.length > 100) return setError(t('journal.validation.tooManyTags'))
    const feeTotal = fees ?? 0
    const notional = entryPrice * size
    if (!Number.isFinite(notional) || !Number.isFinite(notional + feeTotal)) {
      return setError(t('journal.validation.amountsTooLarge'))
    }
    if (exitPrice !== null) {
      const grossPnl = (exitPrice - entryPrice) * size
      if (!Number.isFinite(grossPnl) || !Number.isFinite(grossPnl - feeTotal)) {
        return setError(t('journal.validation.amountsTooLarge'))
      }
    }

    const nextFieldErrors: FieldErrors = {}
    if (exitPrice !== null && exitPrice <= 0) {
      nextFieldErrors.exitPrice = t('journal.validation.exitPricePositive')
    }
    if (stopPrice !== null && stopPrice <= 0) {
      nextFieldErrors.stopPrice = t('journal.validation.stopPricePositive')
    } else if (stopPrice !== null) {
      if (direction === 'long' && stopPrice >= entryPrice) {
        nextFieldErrors.stopPrice = t('journal.validation.stopLongBelowEntry')
      } else if (direction === 'short' && stopPrice <= entryPrice) {
        nextFieldErrors.stopPrice = t('journal.validation.stopShortAboveEntry')
      }
    }
    if (targetPrice !== null && targetPrice <= 0) {
      nextFieldErrors.targetPrice = t('journal.validation.targetPricePositive')
    } else if (targetPrice !== null) {
      if (direction === 'long' && targetPrice <= entryPrice) {
        nextFieldErrors.targetPrice = t('journal.validation.targetLongAboveEntry')
      } else if (direction === 'short' && targetPrice >= entryPrice) {
        nextFieldErrors.targetPrice = t('journal.validation.targetShortBelowEntry')
      }
    }

    const openedTimestamp = trade
      ? mergeDateInputWithTime(openedAt, trade.openedAt)
      : (fromDateInputValue(openedAt)?.getTime() ?? null)
    if (openedTimestamp === null) {
      nextFieldErrors.openedAt = t('journal.validation.openedRequired')
    }
    const closedTimestamp =
      closedAt === ''
        ? null
        : trade
          ? trade.closedAt !== null
            ? mergeDateInputWithTime(closedAt, trade.closedAt)
            : (() => {
                const date = fromDateInputValue(closedAt)
                if (!date) return null
                date.setHours(23, 59, 59, 999)
                return date.getTime()
              })()
          : (() => {
              const date = fromDateInputValue(closedAt)
              return date ? endOfDay(date).getTime() : null
            })()
    if (closedAt !== '' && closedTimestamp === null) {
      nextFieldErrors.closedAt = t('journal.validation.closedInvalid')
    } else if (exitPrice !== null && exitPrice > 0 && closedTimestamp === null) {
      nextFieldErrors.closedAt = t('journal.validation.exitRequiresClosed')
    } else if (exitPrice === null && closedTimestamp !== null) {
      nextFieldErrors.exitPrice = t('journal.validation.closedRequiresExit')
    } else if (
      closedTimestamp !== null &&
      openedTimestamp !== null &&
      closedTimestamp < openedTimestamp
    ) {
      nextFieldErrors.closedAt = t('journal.validation.closedBeforeOpened')
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError(null)
      return
    }
    setFieldErrors({})
    setError(null)
    if (openedTimestamp === null) return

    const draft: TradeDraft = {
      symbol: trimmedSymbol,
      market,
      direction,
      status: exitPrice === null ? 'open' : 'closed',
      entryPrice,
      exitPrice,
      size,
      leverage,
      stopPrice,
      targetPrice,
      fees: fees ?? 0,
      openedAt: openedTimestamp,
      closedAt: closedTimestamp,
      strategy: trimmedStrategy === '' ? null : trimmedStrategy,
      notes: trimmedNotes === '' ? null : trimmedNotes,
      tags: tagList,
      autoClose: autoCloseEligible && autoClose,
      binanceSymbol: effectiveBinanceSymbol,
      coingeckoId: effectiveCoingeckoId,
      mappingOptOut,
    }

    setSaving(true)
    try {
      if (trade) {
        await updateTradeFromForm(trade.id, draft, trade)
      } else {
        await createTrade(draft)
      }
      onSaved?.()
      onClose()
    } catch (saveError) {
      setError(
        saveError instanceof Error && saveError.message === 'trade changed during edit'
          ? t('journal.validation.changedDuringEdit')
          : t('journal.validation.saveFailed'),
      )
      setSaving(false)
    }
  }

  return (
    <>
      <Sheet
        open
        onClose={requestClose}
        title={trade ? t('journal.editTitle', { symbol: trade.symbol }) : t('journal.addTrade')}
        footer={
          <>
            <Button variant="text" onClick={requestClose} disabled={saving}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void handleSave()} disabled={saving}>
              {trade ? t('common.saveChanges') : t('journal.addTrade')}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3" onKeyDown={focusNextFieldOnEnter}>
          <TextField
            label={t('fields.symbol')}
            value={symbol}
            onChange={handleSymbolChange}
            placeholder="BTCUSDT"
            className="col-span-2 sm:col-span-1"
          />
          <SelectField
            label={t('fields.market')}
            value={market}
            options={MARKET_IDS.map((id) => ({ value: id, label: t(`markets.${id}`) }))}
            onChange={handleMarketChange}
          />
          <div className="flex flex-col gap-1">
            <span className="type-label text-on-surface-variant">{t('fields.direction')}</span>
            <SegmentedControl
              value={direction}
              ariaLabel={t('fields.direction')}
              onChange={(next) => {
                setDirection(next)
                clearFieldError('stopPrice')
                clearFieldError('targetPrice')
                setError(null)
              }}
              options={[
                { value: 'long', label: t('direction.long'), tone: 'profit' },
                { value: 'short', label: t('direction.short'), tone: 'loss' },
              ]}
            />
          </div>
          <NumberField
            label={t('fields.entryPrice')}
            value={entryPrice}
            onChange={(value) => {
              entryPriceTouchedRef.current = true
              clearFieldError('stopPrice')
              clearFieldError('targetPrice')
              setError(null)
              setEntryPrice(value)
            }}
            min={0}
            rejectOutOfRange
            hint={currentPriceHint}
          />
          <NumberField
            label={t('fields.exitPrice')}
            value={exitPrice}
            onChange={(value) => {
              clearFieldError('exitPrice')
              clearFieldError('closedAt')
              setError(null)
              setExitPrice(value)
            }}
            min={0}
            rejectOutOfRange
            hint={t('journal.formStatusHint')}
            error={fieldErrors.exitPrice}
          />
          <NumberField
            label={t('fields.size')}
            value={size}
            onChange={(value) => {
              setSize(value)
              setError(null)
            }}
            min={0}
            rejectOutOfRange
          />
          <NumberField
            label={t('fields.leverage')}
            unit="×"
            value={leverage}
            onChange={(value) => {
              setLeverage(value)
              setError(null)
            }}
            min={1}
            rejectOutOfRange
          />
          <NumberField
            label={t('fields.stopPrice')}
            value={stopPrice}
            onChange={(value) => {
              clearFieldError('stopPrice')
              setError(null)
              setStopPrice(value)
            }}
            min={0}
            rejectOutOfRange
            error={fieldErrors.stopPrice}
          />
          <NumberField
            label={t('fields.targetPrice')}
            value={targetPrice}
            onChange={(value) => {
              clearFieldError('targetPrice')
              setError(null)
              setTargetPrice(value)
            }}
            min={0}
            rejectOutOfRange
            error={fieldErrors.targetPrice}
          />
          <ToggleField
            className="col-span-2 sm:col-span-3"
            label={t('journal.autoClose')}
            hint={autoCloseReason ?? t('journal.autoCloseHint')}
            checked={autoCloseEligible && autoClose}
            disabled={!autoCloseEligible}
            onChange={(checked) => {
              if (autoCloseEligible) {
                setAutoClose(checked)
                setError(null)
              }
            }}
          />
          {(isCrypto || market === 'unspecified') && normalizedSymbol !== '' ? (
            <div className="col-span-2 sm:col-span-3">
              <TradeSymbolMapping
                key={normalizedSymbol}
                symbol={normalizedSymbol}
                providers={providers}
                providerChoice={preferences.priceProvider}
                binanceSymbol={effectiveBinanceSymbol}
                coingeckoId={effectiveCoingeckoId}
                autoSelect={market === 'crypto' && !mappingOptOut}
                onSelect={handleSelectMapping}
              />
            </div>
          ) : null}
          <NumberField
            label={t('fields.feesTotal')}
            value={fees}
            onChange={(value) => {
              setFees(value)
              setError(null)
            }}
            min={0}
            rejectOutOfRange
          />
          <DateField
            label={t('fields.opened')}
            value={openedAt}
            onChange={(value) => {
              clearFieldError('openedAt')
              clearFieldError('closedAt')
              setError(null)
              setOpenedAt(value)
            }}
            error={fieldErrors.openedAt}
          />
          <DateField
            label={t('fields.closed')}
            value={closedAt}
            onChange={(value) => {
              clearFieldError('closedAt')
              clearFieldError('exitPrice')
              setError(null)
              setClosedAt(value)
            }}
            hint={t('journal.formStatusHint')}
            error={fieldErrors.closedAt}
          />
          <TextField
            label={t('fields.strategy')}
            value={strategy}
            onChange={(value) => {
              setStrategy(value)
              setError(null)
            }}
            placeholder={t('journal.strategyPlaceholder')}
          />
          <TextField
            label={t('fields.tags')}
            value={tags}
            onChange={(value) => {
              setTags(value)
              setError(null)
            }}
            placeholder="scalp, btc"
            hint={t('journal.tagsHint')}
            className="col-span-2 sm:col-span-1"
          />
          <TextAreaField
            label={t('fields.notes')}
            value={notes}
            onChange={(value) => {
              setNotes(value)
              setError(null)
            }}
            className="col-span-2 sm:col-span-3"
          />
        </div>
        {error ? (
          <p role="alert" className="mt-3 text-xs text-error">
            {error}
          </p>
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
