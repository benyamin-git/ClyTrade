import type { TranslationKey } from '@/i18n/types'
import type { Translator } from '@/i18n/translate'
import { db } from './db'
import { assetSchema, type Asset } from './models/asset'
import type { Market } from './models/market'
import { tradeSchema, type Trade } from './models/trade'

const DAY = 86_400_000
const HOUR = 3_600_000

interface SampleTradeSpec {
  symbol: string
  market?: Market
  binanceSymbol?: string
  coingeckoId?: string
  direction: Trade['direction']
  entryPrice: number
  exitPrice: number | null
  size: number
  leverage: number
  stopPrice: number | null
  targetPrice: number | null
  fees: number
  openedDaysAgo: number
  holdHours: number
  strategy: TranslationKey | null
  notes: TranslationKey | null
  tags: readonly string[]
}

const TRADE_SPECS: readonly SampleTradeSpec[] = [
  {
    symbol: 'BTCUSDT',
    market: 'futures',
    direction: 'long',
    entryPrice: 61200,
    exitPrice: 63800,
    size: 0.08,
    leverage: 10,
    stopPrice: 60200,
    targetPrice: 64500,
    fees: 4.9,
    openedDaysAgo: 118,
    holdHours: 52,
    strategy: 'sampleData.strategy.breakout',
    notes: 'sampleData.notes.dailyCloseAboveRange',
    tags: ['swing', 'btc'],
  },
  {
    symbol: 'ETHUSDT',
    direction: 'short',
    entryPrice: 3420,
    exitPrice: 3180,
    size: 1.6,
    leverage: 10,
    stopPrice: 3560,
    targetPrice: 3100,
    fees: 5.47,
    openedDaysAgo: 112,
    holdHours: 30,
    strategy: 'sampleData.strategy.meanReversion',
    notes: null,
    tags: ['eth', 'fade'],
  },
  {
    symbol: 'SOLUSDT',
    direction: 'long',
    entryPrice: 178.5,
    exitPrice: 165.2,
    size: 30,
    leverage: 5,
    stopPrice: 164,
    targetPrice: 205,
    fees: 5.36,
    openedDaysAgo: 104,
    holdHours: 78,
    strategy: 'sampleData.strategy.trend',
    notes: 'sampleData.notes.stoppedNearRangeLow',
    tags: ['sol'],
  },
  {
    symbol: 'BTCUSDT',
    direction: 'long',
    entryPrice: 58500,
    exitPrice: 62400,
    size: 0.06,
    leverage: 10,
    stopPrice: 57200,
    targetPrice: 63000,
    fees: 3.51,
    openedDaysAgo: 96,
    holdHours: 120,
    strategy: 'sampleData.strategy.breakout',
    notes: null,
    tags: ['btc', 'swing'],
  },
  {
    symbol: 'XRPUSDT',
    direction: 'long',
    entryPrice: 0.52,
    exitPrice: 0.495,
    size: 9000,
    leverage: 5,
    stopPrice: 0.485,
    targetPrice: 0.62,
    fees: 4.68,
    openedDaysAgo: 89,
    holdHours: 42,
    strategy: 'sampleData.strategy.meanReversion',
    notes: null,
    tags: ['xrp'],
  },
  {
    symbol: 'ETHUSDT',
    direction: 'long',
    entryPrice: 2980,
    exitPrice: 3260,
    size: 1.4,
    leverage: 10,
    stopPrice: 2890,
    targetPrice: 3300,
    fees: 4.17,
    openedDaysAgo: 81,
    holdHours: 96,
    strategy: 'sampleData.strategy.trend',
    notes: null,
    tags: ['eth'],
  },
  {
    symbol: 'BNBUSDT',
    direction: 'short',
    entryPrice: 612,
    exitPrice: 566,
    size: 7,
    leverage: 5,
    stopPrice: 632,
    targetPrice: 550,
    fees: 4.28,
    openedDaysAgo: 74,
    holdHours: 64,
    strategy: 'sampleData.strategy.meanReversion',
    notes: null,
    tags: ['bnb', 'fade'],
  },
  {
    symbol: 'BTCUSDT',
    direction: 'short',
    entryPrice: 66900,
    exitPrice: 68200,
    size: 0.05,
    leverage: 10,
    stopPrice: 68000,
    targetPrice: 64000,
    fees: 3.35,
    openedDaysAgo: 66,
    holdHours: 26,
    strategy: 'sampleData.strategy.breakout',
    notes: 'sampleData.notes.failedBreakdown',
    tags: ['btc'],
  },
  {
    symbol: 'SOLUSDT',
    direction: 'long',
    entryPrice: 142.3,
    exitPrice: 158.9,
    size: 28,
    leverage: 5,
    stopPrice: 135,
    targetPrice: 165,
    fees: 3.98,
    openedDaysAgo: 58,
    holdHours: 150,
    strategy: 'sampleData.strategy.trend',
    notes: null,
    tags: ['sol', 'swing'],
  },
  {
    symbol: 'LINKUSDT',
    direction: 'long',
    entryPrice: 15.8,
    exitPrice: 18.4,
    size: 260,
    leverage: 5,
    stopPrice: 14.9,
    targetPrice: 19,
    fees: 4.11,
    openedDaysAgo: 51,
    holdHours: 88,
    strategy: 'sampleData.strategy.breakout',
    notes: null,
    tags: ['link'],
  },
  {
    symbol: 'ETHUSDT',
    direction: 'short',
    entryPrice: 3520,
    exitPrice: 3640,
    size: 1.2,
    leverage: 10,
    stopPrice: 3610,
    targetPrice: 3300,
    fees: 4.22,
    openedDaysAgo: 44,
    holdHours: 20,
    strategy: 'sampleData.strategy.meanReversion',
    notes: 'sampleData.notes.newsSpike',
    tags: ['eth'],
  },
  {
    symbol: 'BTCUSDT',
    direction: 'long',
    entryPrice: 64100,
    exitPrice: 67800,
    size: 0.045,
    leverage: 10,
    stopPrice: 63000,
    targetPrice: 68000,
    fees: 2.88,
    openedDaysAgo: 36,
    holdHours: 140,
    strategy: 'sampleData.strategy.trend',
    notes: null,
    tags: ['btc', 'swing'],
  },
  {
    symbol: 'SOLUSDT',
    direction: 'short',
    entryPrice: 192.4,
    exitPrice: 174.1,
    size: 22,
    leverage: 5,
    stopPrice: 200,
    targetPrice: 170,
    fees: 4.23,
    openedDaysAgo: 27,
    holdHours: 72,
    strategy: 'sampleData.strategy.meanReversion',
    notes: null,
    tags: ['sol'],
  },
  {
    symbol: 'XRPUSDT',
    direction: 'short',
    entryPrice: 0.61,
    exitPrice: 0.655,
    size: 7500,
    leverage: 5,
    stopPrice: 0.64,
    targetPrice: 0.55,
    fees: 4.58,
    openedDaysAgo: 19,
    holdHours: 34,
    strategy: 'sampleData.strategy.breakout',
    notes: 'sampleData.notes.stopRun',
    tags: ['xrp'],
  },
  {
    symbol: 'BNBUSDT',
    direction: 'long',
    entryPrice: 548,
    exitPrice: 601,
    size: 6.5,
    leverage: 5,
    stopPrice: 530,
    targetPrice: 610,
    fees: 3.56,
    openedDaysAgo: 12,
    holdHours: 110,
    strategy: 'sampleData.strategy.trend',
    notes: null,
    tags: ['bnb'],
  },
  {
    symbol: 'ETHUSDT',
    direction: 'long',
    entryPrice: 3310,
    exitPrice: 3480,
    size: 1.3,
    leverage: 10,
    stopPrice: 3220,
    targetPrice: 3550,
    fees: 4.3,
    openedDaysAgo: 6,
    holdHours: 58,
    strategy: 'sampleData.strategy.breakout',
    notes: null,
    tags: ['eth', 'swing'],
  },
  {
    symbol: 'BTCUSDT',
    direction: 'long',
    entryPrice: 68200,
    exitPrice: null,
    size: 0.04,
    leverage: 10,
    stopPrice: 66800,
    targetPrice: 72000,
    fees: 2.73,
    openedDaysAgo: 3,
    holdHours: 0,
    strategy: 'sampleData.strategy.trend',
    notes: 'sampleData.notes.stillHolding',
    tags: ['btc'],
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
  },
  {
    symbol: 'SOLUSDT',
    direction: 'long',
    entryPrice: 181.2,
    exitPrice: null,
    size: 20,
    leverage: 5,
    stopPrice: 172,
    targetPrice: 205,
    fees: 3.62,
    openedDaysAgo: 1,
    holdHours: 0,
    strategy: 'sampleData.strategy.meanReversion',
    notes: null,
    tags: ['sol'],
    binanceSymbol: 'SOLUSDT',
    coingeckoId: 'solana',
  },
]

interface SampleAssetSpec {
  symbol: string
  market?: Market
  autoPrice?: boolean
  binanceSymbol?: string
  coingeckoId?: string
  name: TranslationKey
  quantity: number
  averageCost: number
  currentPrice: number | null
  notes: TranslationKey | null
}

const ASSET_SPECS: readonly SampleAssetSpec[] = [
  {
    symbol: 'BTC',
    name: 'sampleData.assetName.bitcoin',
    quantity: 0.15,
    averageCost: 52000,
    currentPrice: 68200,
    notes: 'sampleData.notes.coreHolding',
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
  },
  {
    symbol: 'ETH',
    name: 'sampleData.assetName.ethereum',
    quantity: 2.5,
    averageCost: 2800,
    currentPrice: 3410,
    notes: null,
    binanceSymbol: 'ETHUSDT',
    coingeckoId: 'ethereum',
  },
  {
    symbol: 'SOL',
    name: 'sampleData.assetName.solana',
    quantity: 40,
    averageCost: 120,
    currentPrice: 181.2,
    notes: null,
    binanceSymbol: 'SOLUSDT',
    coingeckoId: 'solana',
  },
  {
    symbol: 'LINK',
    name: 'sampleData.assetName.chainlink',
    quantity: 150,
    averageCost: 14.5,
    currentPrice: 19.2,
    notes: null,
    binanceSymbol: 'LINKUSDT',
    coingeckoId: 'chainlink',
  },
  {
    symbol: 'USDT',
    market: 'crypto',
    autoPrice: false,
    name: 'sampleData.assetName.tether',
    quantity: 500,
    averageCost: 1,
    currentPrice: null,
    notes: 'sampleData.notes.dryPowder',
  },
  {
    symbol: 'ARB',
    name: 'sampleData.assetName.arbitrum',
    quantity: 800,
    averageCost: 1.2,
    currentPrice: 1.05,
    notes: null,
    binanceSymbol: 'ARBUSDT',
    coingeckoId: 'arbitrum',
  },
]

export function buildSampleData(now: number, t: Translator): { trades: Trade[]; assets: Asset[] } {
  const trades = TRADE_SPECS.map((spec, index) => {
    const openedAt = now - spec.openedDaysAgo * DAY
    const closedAt = spec.exitPrice === null ? null : openedAt + spec.holdHours * HOUR
    return {
      id: `sample-trade-${String(index + 1).padStart(2, '0')}`,
      symbol: spec.symbol,
      market: spec.market ?? 'crypto',
      direction: spec.direction,
      status: spec.exitPrice === null ? 'open' : 'closed',
      entryPrice: spec.entryPrice,
      exitPrice: spec.exitPrice,
      size: spec.size,
      leverage: spec.leverage,
      stopPrice: spec.stopPrice,
      targetPrice: spec.targetPrice,
      fees: spec.fees,
      openedAt,
      closedAt,
      strategy: spec.strategy === null ? null : t(spec.strategy),
      notes: spec.notes === null ? null : t(spec.notes),
      tags: [...spec.tags],
      autoClose: false,
      isSample: true,
      binanceSymbol: spec.binanceSymbol ?? null,
      coingeckoId: spec.coingeckoId ?? null,
      createdAt: openedAt,
      updatedAt: closedAt ?? openedAt,
    } satisfies Trade
  })

  const assets = ASSET_SPECS.map((spec, index) => {
    const live = spec.autoPrice ?? (spec.market ?? 'crypto') === 'crypto'
    return {
      id: `sample-asset-${String(index + 1).padStart(2, '0')}`,
      symbol: spec.symbol,
      market: spec.market ?? 'crypto',
      name: t(spec.name),
      quantity: spec.quantity,
      averageCost: spec.averageCost,
      currentPrice: spec.currentPrice,
      notes: spec.notes === null ? null : t(spec.notes),
      autoPrice: live,
      priceUpdatedAt: live && spec.currentPrice !== null ? now : null,
      isSample: true,
      binanceSymbol: spec.binanceSymbol ?? null,
      coingeckoId: spec.coingeckoId ?? null,
      createdAt: now,
      updatedAt: now,
    } satisfies Asset
  })

  return { trades, assets }
}

export async function loadSampleData(t: Translator, now = Date.now()): Promise<void> {
  const { trades, assets } = buildSampleData(now, t)
  const parsedTrades = trades.map((trade) => tradeSchema.parse(trade))
  const parsedAssets = assets.map((asset) => assetSchema.parse(asset))
  await db.transaction('rw', db.trades, db.assets, async () => {
    await db.trades.filter((trade) => trade.isSample === true).delete()
    await db.assets.filter((asset) => asset.isSample === true).delete()
    await db.trades.bulkPut(parsedTrades)
    await db.assets.bulkPut(parsedAssets)
  })
}

export async function removeSampleData(): Promise<{ trades: number; assets: number }> {
  return db.transaction('rw', db.trades, db.assets, async () => {
    const trades = await db.trades.filter((trade) => trade.isSample === true).delete()
    const assets = await db.assets.filter((asset) => asset.isSample === true).delete()
    return { trades, assets }
  })
}

export async function hasSampleData(): Promise<boolean> {
  const [trades, assets] = await Promise.all([
    db.trades.filter((trade) => trade.isSample === true).count(),
    db.assets.filter((asset) => asset.isSample === true).count(),
  ])
  return trades > 0 || assets > 0
}
