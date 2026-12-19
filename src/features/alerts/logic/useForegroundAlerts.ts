import { useEffect, useMemo, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDataGeneration, isDataGenerationCurrent } from '@/data/coordinator'
import type { Asset } from '@/data/models/asset'
import type { AlertEvent, PriceAlert } from '@/data/models/price'
import type { Trade } from '@/data/models/trade'
import { listAlertEvents, listAlerts } from '@/data/repositories/alerts.repo'
import { listAssets } from '@/data/repositories/assets.repo'
import { listTrades } from '@/data/repositories/trades.repo'
import { useI18n } from '@/i18n/I18nContext'
import { runAlertEvaluation } from '@/market/engine'
import { priceKeyFor, type MarketRef } from '@/market/types'
import { usePrices } from '@/market/usePrices'
import { isReviewEvent } from './alertActivity'
import { buildAutoCloseNote } from './autoCloseNote'
import { buildGroupedNotification, showNotification } from './notifications'
import { waitForNativeImport } from './useBackgroundSync'

interface ForegroundData {
  trades: Trade[]
  rules: PriceAlert[]
  assets: Asset[]
}

function addRef(byKey: Map<string, MarketRef>, ref: MarketRef): void {
  const existing = byKey.get(ref.key)
  if (!existing) {
    byKey.set(ref.key, ref)
    return
  }
  byKey.set(ref.key, {
    ...existing,
    binanceSymbol: existing.binanceSymbol ?? ref.binanceSymbol,
    coingeckoId: existing.coingeckoId ?? ref.coingeckoId,
  })
}

function buildRefs(data: ForegroundData | undefined): MarketRef[] {
  if (!data) return []
  const byKey = new Map<string, MarketRef>()

  for (const trade of data.trades) {
    if (trade.isSample === true) continue
    if (trade.market !== 'crypto') continue
    if (trade.status !== 'open') continue
    if (trade.targetPrice === null && trade.stopPrice === null) continue
    if (trade.binanceSymbol === null && trade.coingeckoId === null) continue
    addRef(byKey, {
      key: priceKeyFor(trade),
      symbol: trade.symbol,
      binanceSymbol: trade.binanceSymbol,
      coingeckoId: trade.coingeckoId,
    })
  }

  for (const rule of data.rules) {
    if (!rule.enabled) continue
    if (rule.binanceSymbol === null && rule.coingeckoId === null) continue
    addRef(byKey, {
      key: priceKeyFor(rule),
      symbol: rule.symbol,
      binanceSymbol: rule.binanceSymbol,
      coingeckoId: rule.coingeckoId,
    })
  }

  for (const asset of data.assets) {
    if (asset.isSample === true) continue
    if (asset.market !== 'crypto' || !asset.autoPrice) continue
    if (asset.binanceSymbol === null && asset.coingeckoId === null) continue
    addRef(byKey, {
      key: priceKeyFor(asset),
      symbol: asset.symbol,
      binanceSymbol: asset.binanceSymbol,
      coingeckoId: asset.coingeckoId,
    })
  }

  return [...byKey.values()]
}

function evaluatedFingerprint(data: ForegroundData | undefined): string {
  if (!data) return ''
  return JSON.stringify({
    trades: data.trades
      .filter((trade) => trade.isSample !== true)
      .map((trade) => [
        trade.id,
        trade.symbol,
        trade.market,
        trade.direction,
        trade.status,
        trade.targetPrice,
        trade.stopPrice,
        trade.autoClose,
        trade.binanceSymbol,
        trade.coingeckoId,
      ]),
    rules: data.rules.map((rule) => [
      rule.id,
      rule.kind,
      rule.symbol,
      rule.enabled,
      rule.priceMode,
      rule.level,
      rule.rangeLow,
      rule.rangeHigh,
      rule.percent,
      rule.percentDirection,
      rule.repeat,
      rule.cooldownMinutes,
      rule.referencePrice,
      rule.binanceSymbol,
      rule.coingeckoId,
    ]),
    assets: data.assets
      .filter((asset) => asset.isSample !== true)
      .map((asset) => [
        asset.id,
        asset.symbol,
        asset.market,
        asset.autoPrice,
        asset.binanceSymbol,
        asset.coingeckoId,
      ]),
  })
}

function orderNotificationEvents(
  events: readonly AlertEvent[],
  data: ForegroundData | undefined,
): AlertEvent[] {
  if (!data) return [...events]
  const tradeOrder = new Map(data.trades.map((trade, index) => [trade.id, index]))
  const ruleOrder = new Map(data.rules.map((rule, index) => [rule.id, index]))
  const entityCount = data.trades.length + data.rules.length
  const rank = (event: AlertEvent): number => {
    const reviewBase = isReviewEvent(event) ? entityCount + 1 : 0
    if (event.tradeId !== null) {
      const index = tradeOrder.get(event.tradeId)
      if (index !== undefined) return reviewBase + index
    }
    if (event.ruleId !== null) {
      const index = ruleOrder.get(event.ruleId)
      if (index !== undefined) return reviewBase + data.trades.length + index
    }
    return reviewBase + entityCount
  }
  return [...events].sort((left, right) => right.at - left.at || rank(left) - rank(right))
}

export function useForegroundAlerts(): void {
  const { t } = useI18n()
  const stored = useLiveQuery<ForegroundData>(
    async () => ({
      trades: await listTrades(),
      rules: await listAlerts(),
      assets: await listAssets(),
    }),
    [],
  )
  const refs = useMemo(() => buildRefs(stored), [stored])
  const inputKey = useMemo(() => evaluatedFingerprint(stored), [stored])
  const { prices } = usePrices(refs, 'timer')
  const runningRef = useRef(false)
  const dirtyRef = useRef(false)
  const tRef = useRef(t)
  const storedRef = useRef(stored)
  const lastInputKeyRef = useRef(inputKey)
  const aliveRef = useRef(true)

  useEffect(() => {
    tRef.current = t
  }, [t])

  useEffect(() => {
    storedRef.current = stored
  }, [stored])

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  useEffect(() => {
    if (prices.size === 0 && inputKey === lastInputKeyRef.current) return
    lastInputKeyRef.current = inputKey

    const evaluate = async () => {
      if (runningRef.current) {
        dirtyRef.current = true
        return
      }
      runningRef.current = true
      try {
        const generation = await getDataGeneration()
        await waitForNativeImport()
        if (!(await isDataGenerationCurrent(generation))) return
        const before = new Set((await listAlertEvents()).map((event) => event.id))
        await runAlertEvaluation({
          generation,
          note: (input) => buildAutoCloseNote(tRef.current, input),
        })
        if (!(await isDataGenerationCurrent(generation))) return

        const created = (await listAlertEvents()).filter(
          (event) => event.status === 'unread' && !before.has(event.id),
        )
        if (created.length === 0) return

        const payload = buildGroupedNotification(
          orderNotificationEvents(created, storedRef.current),
          tRef.current,
        )
        if (payload && document.visibilityState === 'visible') await showNotification(payload)
      } catch {
        return
      } finally {
        runningRef.current = false
        if (aliveRef.current && dirtyRef.current) {
          dirtyRef.current = false
          void evaluate()
        }
      }
    }

    void evaluate()
  }, [prices, inputKey])
}
