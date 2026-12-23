import { useEffect, useMemo, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDataGeneration, isDataGenerationCurrent } from '@/data/coordinator'
import { listAssets, updateAsset } from '@/data/repositories/assets.repo'
import { usePrices } from '@/market/usePrices'
import { STALE_MS, priceKeyFor, type MarketRef } from '@/market/types'
import { shouldWriteAutoPrice } from './autoPrice'

export function useAutoPriceSync(): void {
  const assets = useLiveQuery(() => listAssets(), [], undefined)
  const refs = useMemo<MarketRef[]>(
    () =>
      (assets ?? [])
        .filter(
          (asset) =>
            asset.market === 'crypto' &&
            asset.autoPrice &&
            (asset.binanceSymbol !== null || asset.coingeckoId !== null),
        )
        .map((asset) => ({
          key: priceKeyFor(asset),
          symbol: asset.symbol,
          binanceSymbol: asset.binanceSymbol,
          coingeckoId: asset.coingeckoId,
        })),
    [assets],
  )
  const { prices } = usePrices(refs, 'portfolio')
  const writtenFetchedAt = useRef(new Map<string, string>())

  useEffect(() => {
    if (!assets) return
    let cancelled = false
    const run = async () => {
      const generation = await getDataGeneration()
      if (cancelled) return
      const currentTime = Date.now()
      for (const asset of assets) {
        if (cancelled) break
        const quoteKey = priceKeyFor(asset)
        const price = prices.get(quoteKey)
        if (price === undefined) continue
        if (!shouldWriteAutoPrice(asset, price, currentTime, STALE_MS)) continue
        const marker = `${quoteKey}|${price.fetchedAt}`
        if (asset.currentPrice !== null && writtenFetchedAt.current.get(asset.id) === marker) {
          continue
        }
        if (!(await isDataGenerationCurrent(generation))) continue
        if (cancelled) break
        try {
          await updateAsset(
            asset.id,
            {
              currentPrice: price.price,
              priceUpdatedAt: price.sourceTimestamp ?? price.fetchedAt,
            },
            {
              generation,
              expectedMarket: 'crypto',
              expectedAutoPrice: true,
              expectedSymbol: asset.symbol,
              expectedBinanceSymbol: asset.binanceSymbol,
              expectedCoingeckoId: asset.coingeckoId,
            },
          )
          writtenFetchedAt.current.set(asset.id, marker)
        } catch {
          writtenFetchedAt.current.delete(asset.id)
        }
      }
    }
    void run().catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [assets, prices])
}
