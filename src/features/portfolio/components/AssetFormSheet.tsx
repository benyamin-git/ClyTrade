import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Asset, AssetDraft } from '@/data/models/asset'
import { MARKET_IDS, type Market } from '@/data/models/market'
import { createAsset, updateAsset } from '@/data/repositories/assets.repo'
import { getMarketApiKey } from '@/data/repositories/settings.repo'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import { createMarketProviders } from '@/market/providers'
import { pickPreferredCandidate, type SymbolCandidate } from '@/market/symbols'
import { STALE_MS, priceKeyFor, type MarketProvider, type MarketRef } from '@/market/types'
import { usePrices } from '@/market/usePrices'
import { useSymbolCandidates } from '@/market/useSymbolCandidates'
import { Button } from '@/ui/components/Button'
import { NumberField } from '@/ui/components/NumberField'
import { SelectField } from '@/ui/components/SelectField'
import { Sheet } from '@/ui/components/Sheet'
import { SymbolPicker } from '@/ui/components/SymbolPicker'
import { TextAreaField } from '@/ui/components/TextAreaField'
import { TextField } from '@/ui/components/TextField'
import { ToggleField } from '@/ui/components/ToggleField'
import { focusNextFieldOnEnter } from '@/ui/components/enterNextField'

export interface AssetFormSheetProps {
  asset: Asset | null
  onClose: () => void
}

interface AssetSymbolMappingProps {
  symbol: string
  providers: readonly MarketProvider[]
  binanceSymbol: string | null
  coingeckoId: string | null
  autoSelect: boolean
  onSelect: (candidate: SymbolCandidate | null) => void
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

function AssetSymbolMapping({
  symbol,
  providers,
  binanceSymbol,
  coingeckoId,
  autoSelect,
  onSelect,
}: AssetSymbolMappingProps) {
  const { t } = useI18n()
  const { candidates, loading } = useSymbolCandidates(symbol, providers)
  const preferred = pickPreferredCandidate(candidates)
  const hasMapping = binanceSymbol !== null || coingeckoId !== null
  const touchedRef = useRef(false)

  useEffect(() => {
    if (!autoSelect || touchedRef.current) return
    if (preferred === null || hasMapping) return
    if (preferred.binanceSymbol === null && preferred.coingeckoId === null) return
    onSelect(preferred)
  }, [autoSelect, preferred, hasMapping, onSelect])

  if (loading) return null
  if (!hasMapping && candidates.length === 0) {
    return (
      <p role="status" className="text-xs text-on-surface-variant">
        {t('portfolio.priceUnavailable')}
      </p>
    )
  }
  if (candidates.length === 0) return null

  return (
    <SymbolPicker
      label={t('portfolio.symbolMapping')}
      candidates={candidates}
      value={findSelectedCandidate(candidates, binanceSymbol, coingeckoId)}
      onChange={(candidate) => {
        touchedRef.current = true
        onSelect(candidate)
      }}
    />
  )
}

export function AssetFormSheet({ asset, onClose }: AssetFormSheetProps) {
  const { preferences } = usePreferences()
  const { t } = useI18n()
  const initialMarket = asset?.market ?? preferences.defaultMarket
  const [symbol, setSymbol] = useState(asset?.symbol ?? '')
  const [market, setMarket] = useState<Market>(initialMarket)
  const [name, setName] = useState(asset?.name ?? '')
  const [quantity, setQuantity] = useState<number | null>(asset?.quantity ?? null)
  const [averageCost, setAverageCost] = useState<number | null>(asset?.averageCost ?? null)
  const [currentPrice, setCurrentPrice] = useState<number | null>(asset?.currentPrice ?? null)
  const [autoPrice, setAutoPrice] = useState(
    asset ? asset.autoPrice : initialMarket === 'crypto' || initialMarket === 'unspecified',
  )
  const [binanceSymbol, setBinanceSymbol] = useState<string | null>(asset?.binanceSymbol ?? null)
  const [coingeckoId, setCoingeckoId] = useState<string | null>(asset?.coingeckoId ?? null)
  const [notes, setNotes] = useState(asset?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{
    quantity?: string
    averageCost?: string
    currentPrice?: string
  }>({})
  const [saving, setSaving] = useState(false)

  const normalizedSymbol = symbol.trim().toUpperCase()
  const [mappingSymbol, setMappingSymbol] = useState(normalizedSymbol)
  const mappingIsCurrent = mappingSymbol === normalizedSymbol
  const effectiveBinanceSymbol = mappingIsCurrent ? binanceSymbol : null
  const effectiveCoingeckoId = mappingIsCurrent ? coingeckoId : null
  const selectionKey = `${normalizedSymbol}|${effectiveBinanceSymbol ?? ''}|${effectiveCoingeckoId ?? ''}`

  const autoPriceTouchedRef = useRef(false)
  const priceTouchedRef = useRef(false)
  const prefilledRef = useRef<{ price: number; selectionKey: string } | null>(null)

  const clearPrefilledPrice = useCallback((nextSelectionKey: string) => {
    const prefilled = prefilledRef.current
    if (prefilled === null || prefilled.selectionKey === nextSelectionKey) return
    if (priceTouchedRef.current) return
    prefilledRef.current = null
    setCurrentPrice((value) => (value === prefilled.price ? null : value))
  }, [])

  const apiKey = useLiveQuery(() => getMarketApiKey(), [])
  const providers = useMemo(() => createMarketProviders(apiKey ?? null), [apiKey])

  const priceRefs = useMemo<MarketRef[]>(() => {
    if (!autoPrice || market !== 'crypto' || normalizedSymbol === '') return []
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
  }, [autoPrice, market, normalizedSymbol, effectiveBinanceSymbol, effectiveCoingeckoId])

  const { prices } = usePrices(priceRefs, 'detail')
  const priceRef = priceRefs[0]
  const currentQuote = priceRef ? prices.get(priceRef.key) : undefined

  const handleSelectMapping = useCallback(
    (candidate: SymbolCandidate | null) => {
      const nextBinanceSymbol = candidate?.binanceSymbol ?? null
      const nextCoingeckoId = candidate?.coingeckoId ?? null
      clearPrefilledPrice(`${normalizedSymbol}|${nextBinanceSymbol ?? ''}|${nextCoingeckoId ?? ''}`)
      setMappingSymbol(normalizedSymbol)
      setBinanceSymbol(nextBinanceSymbol)
      setCoingeckoId(nextCoingeckoId)
      if (candidate !== null && market === 'unspecified') {
        setMarket('crypto')
        setAutoPrice(true)
      }
    },
    [normalizedSymbol, clearPrefilledPrice, market],
  )

  function handleSymbolChange(next: string) {
    const nextNormalized = next.trim().toUpperCase()
    if (nextNormalized !== normalizedSymbol) {
      clearPrefilledPrice(`${nextNormalized}|`)
    }
    setSymbol(next)
  }

  useEffect(() => {
    if (priceTouchedRef.current || currentPrice !== null) return
    if (currentQuote === undefined) return
    if (Date.now() - currentQuote.fetchedAt >= STALE_MS) return

    const price = currentQuote.price
    const key = selectionKey
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled || priceTouchedRef.current || prefilledRef.current !== null) return
      prefilledRef.current = { price, selectionKey: key }
      setCurrentPrice(price)
    })

    return () => {
      cancelled = true
    }
  }, [currentQuote, currentPrice, selectionKey])

  function handleMarketChange(next: Market) {
    if (next !== 'crypto') {
      clearPrefilledPrice(`${normalizedSymbol}|market:${next}`)
      setBinanceSymbol(null)
      setCoingeckoId(null)
      setMappingSymbol(normalizedSymbol)
    }
    setMarket(next)
    if (next !== 'crypto') {
      setAutoPrice(false)
      return
    }
    if (!asset && !autoPriceTouchedRef.current) setAutoPrice(true)
  }

  async function handleSave() {
    const trimmedSymbol = symbol.trim().toUpperCase()
    if (trimmedSymbol === '') return setError(t('portfolio.validation.symbolRequired'))
    const nextFieldErrors: { quantity?: string; averageCost?: string; currentPrice?: string } = {}
    if (quantity === null) {
      nextFieldErrors.quantity = t('portfolio.validation.quantityRequired')
    } else if (!Number.isFinite(quantity) || quantity <= 0) {
      nextFieldErrors.quantity = t('portfolio.validation.quantityPositive')
    }
    if (averageCost === null) {
      nextFieldErrors.averageCost = t('portfolio.validation.avgCostRequired')
    } else if (!Number.isFinite(averageCost) || averageCost < 0) {
      nextFieldErrors.averageCost = t('portfolio.validation.avgCostNegative')
    }
    if (currentPrice !== null && (!Number.isFinite(currentPrice) || currentPrice <= 0)) {
      nextFieldErrors.currentPrice = t('portfolio.validation.currentPricePositive')
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setError(null)
      setFieldErrors(nextFieldErrors)
      return
    }
    setError(null)
    setFieldErrors({})

    const draft: AssetDraft = {
      symbol: trimmedSymbol,
      market,
      name: name.trim() === '' ? null : name.trim(),
      quantity: quantity as number,
      averageCost: averageCost as number,
      currentPrice,
      notes: notes.trim() === '' ? null : notes.trim(),
      autoPrice,
      binanceSymbol: effectiveBinanceSymbol,
      coingeckoId: effectiveCoingeckoId,
    }

    setSaving(true)
    try {
      if (asset) {
        await updateAsset(asset.id, draft)
      } else {
        await createAsset(draft)
      }
      onClose()
    } catch {
      setError(t('portfolio.validation.saveFailed'))
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={asset ? t('portfolio.editTitle', { symbol: asset.symbol }) : t('portfolio.addAsset')}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving}>
            {asset ? t('common.saveChanges') : t('portfolio.addAsset')}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3" onKeyDown={focusNextFieldOnEnter}>
        <TextField
          label={t('fields.symbol')}
          value={symbol}
          onChange={handleSymbolChange}
          placeholder="BTC"
        />
        <SelectField
          label={t('fields.market')}
          value={market}
          options={MARKET_IDS.map((id) => ({ value: id, label: t(`markets.${id}`) }))}
          onChange={handleMarketChange}
        />
        <TextField
          label={t('fields.name')}
          value={name}
          onChange={setName}
          placeholder={t('portfolio.namePlaceholder')}
          className="col-span-1 sm:col-span-2"
        />
        <NumberField
          label={t('fields.quantity')}
          value={quantity}
          onChange={(value) => {
            setFieldErrors((current) => ({ ...current, quantity: undefined }))
            setQuantity(value)
          }}
          min={0}
          error={fieldErrors.quantity}
        />
        <NumberField
          label={t('fields.averageCost')}
          value={averageCost}
          onChange={(value) => {
            setFieldErrors((current) => ({ ...current, averageCost: undefined }))
            setAverageCost(value)
          }}
          min={0}
          hint={t('portfolio.avgCostHint')}
          error={fieldErrors.averageCost}
        />
        <NumberField
          label={t('fields.currentPrice')}
          value={currentPrice}
          onChange={(value) => {
            priceTouchedRef.current = true
            setFieldErrors((current) => ({ ...current, currentPrice: undefined }))
            setCurrentPrice(value)
          }}
          min={0}
          hint={t('portfolio.currentPriceHint')}
          error={fieldErrors.currentPrice}
        />
        {market === 'crypto' ? (
          <ToggleField
            className="col-span-2 sm:col-span-3"
            label={t('portfolio.autoPrice')}
            hint={t('portfolio.autoPriceHint')}
            checked={autoPrice}
            onChange={(checked) => {
              autoPriceTouchedRef.current = true
              setAutoPrice(checked)
            }}
          />
        ) : null}
        {normalizedSymbol !== '' &&
        (market === 'unspecified' || (market === 'crypto' && autoPrice)) ? (
          <div className="col-span-2 sm:col-span-3">
            <AssetSymbolMapping
              key={normalizedSymbol}
              symbol={normalizedSymbol}
              providers={providers}
              binanceSymbol={effectiveBinanceSymbol}
              coingeckoId={effectiveCoingeckoId}
              autoSelect={market === 'crypto'}
              onSelect={handleSelectMapping}
            />
          </div>
        ) : null}
        <TextAreaField
          label={t('fields.notes')}
          value={notes}
          onChange={setNotes}
          className="col-span-2 sm:col-span-3"
        />
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-xs text-error">
          {error}
        </p>
      ) : null}
    </Sheet>
  )
}
