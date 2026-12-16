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
            asset.isSample !== true &&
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
  const writtenFetchedAt = useRef(new Map<string, number>())

  useEffect(() => {
    if (!assets) return
    let cancelled = false
    const run = async () => {
      const generation = await getDataGeneration()
      const currentTime = Date.now()
      for (const asset of assets) {
        if (asset.isSample === true) continue
        const price = prices.get(priceKeyFor(asset))
        if (price === undefined) continue
        if (!shouldWriteAutoPrice(asset, price, currentTime, STALE_MS)) continue
        if (writtenFetchedAt.current.get(asset.id) === price.fetchedAt) continue
        if (cancelled || !(await isDataGenerationCurrent(generation))) continue
        writtenFetchedAt.current.set(asset.id, price.fetchedAt)
        await updateAsset(
          asset.id,
          {
            currentPrice: price.price,
            priceUpdatedAt: price.sourceTimestamp ?? price.fetchedAt,
          },
          { generation, expectedMarket: 'crypto', expectedAutoPrice: true },
        ).catch(() => undefined)
      }
    }
    void run().catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [assets, prices])
}
