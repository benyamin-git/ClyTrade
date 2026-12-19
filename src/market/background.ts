import { z } from 'zod'
import {
  alertEventKindSchema,
  priceProviderSchema,
  type AlertPercentDirection,
  type AlertPriceMode,
  type AlertRepeat,
  type PriceAlert,
  type PriceProviderChoice,
} from '@/data/models/price'
import {
  COINGECKO_MONTHLY_LIMIT,
  monthKey,
  type MarketUsage,
  type Preferences,
} from '@/data/models/settings'
import type { Trade } from '@/data/models/trade'
import { readNativeEvents, writeNativeSnapshot } from '@/lib/native'
import { priceKeyFor, STALE_MS } from './types'

export interface BackgroundTrade {
  id: string
  symbol: string
  direction: 'long' | 'short'
  entryPrice: number
  targetPrice: number | null
  stopPrice: number | null
  autoClose: boolean
  binanceSymbol: string | null
  coingeckoId: string | null
  updatedAt: number
  priceKey: string
  configKey: string
}

export interface BackgroundRule {
  id: string
  symbol: string
  kind: 'price' | 'percent'
  priceMode: AlertPriceMode | null
  level: number | null
  rangeLow: number | null
  rangeHigh: number | null
  percent: number | null
  percentDirection: AlertPercentDirection | null
  repeat: AlertRepeat
  cooldownMinutes: number
  referencePrice: number | null
  lastPrice: number | null
  armed: boolean
  lastFiredAt: number | null
  binanceSymbol: string | null
  coingeckoId: string | null
  updatedAt: number
  priceKey: string
  note: string | null
}

export interface BackgroundNotificationTemplate {
  title: string
  fallbackTitle?: string
  body: string
  item?: string
  itemNote?: string
  more?: string
  kinds?: Partial<Record<z.infer<typeof alertEventKindSchema>, string>>
}

export interface BackgroundQuota {
  month: string
  webCoingeckoRequests: number
  limit: number
}

export interface BackgroundSnapshot {
  version: 2
  generatedAt: number
  generation: number
  locale: 'en' | 'fa'
  provider: PriceProviderChoice
  coingeckoKey?: string | null
  backgroundMonitoring: boolean
  windowsCloseBehavior: 'unset' | 'tray' | 'quit'
  staleMs: number
  quota: BackgroundQuota
  notification: BackgroundNotificationTemplate
  trades: BackgroundTrade[]
  rules: BackgroundRule[]
}

const backgroundPrice = z.number().finite().positive()

const backgroundRuleStateSchema = z.object({
  armed: z.boolean(),
  lastPrice: backgroundPrice.nullable(),
  lastFiredAt: z.number().nullable(),
  referencePrice: backgroundPrice.nullable(),
  enabled: z.boolean(),
  ruleUpdatedAt: z.number().nullable().optional(),
})

export const backgroundEventSchema = z.object({
  id: z.string().min(1).max(512),
  kind: alertEventKindSchema,
  tradeId: z.string().max(128).nullable(),
  ruleId: z.string().max(128).nullable(),
  symbol: z.string().min(1).max(64),
  price: backgroundPrice,
  level: backgroundPrice.nullable(),
  targetPrice: backgroundPrice.nullable(),
  stopPrice: backgroundPrice.nullable(),
  direction: z.enum(['long', 'short']),
  at: z.number(),
  provider: priceProviderSchema,
  binanceSymbol: z.string().max(128).nullable().optional(),
  coingeckoId: z.string().max(128).nullable().optional(),
  ruleState: backgroundRuleStateSchema.optional(),
  note: z.string().max(2000).nullable().optional(),
})

export type BackgroundEvent = z.infer<typeof backgroundEventSchema>

export interface BackgroundSnapshotInput {
  now: number
  generation?: number
  locale: 'en' | 'fa'
  preferences: Preferences
  coingeckoKey: string | null
  usage?: MarketUsage
  notification: BackgroundNotificationTemplate
  trades: readonly Trade[]
  rules: readonly PriceAlert[]
}

export function buildBackgroundSnapshot(input: BackgroundSnapshotInput): BackgroundSnapshot {
  const trades = input.trades
    .filter(
      (trade) =>
        trade.isSample !== true &&
        trade.market === 'crypto' &&
        trade.status === 'open' &&
        (trade.targetPrice !== null || trade.stopPrice !== null) &&
        (trade.binanceSymbol !== null || trade.coingeckoId !== null),
    )
    .map((trade): BackgroundTrade => ({
      id: trade.id,
      symbol: trade.symbol,
      direction: trade.direction,
      entryPrice: trade.entryPrice,
      targetPrice: trade.targetPrice,
      stopPrice: trade.stopPrice,
      autoClose: trade.autoClose,
      binanceSymbol: trade.binanceSymbol,
      coingeckoId: trade.coingeckoId,
      updatedAt: trade.updatedAt,
      priceKey: priceKeyFor(trade),
      configKey: `${trade.direction}|${trade.targetPrice ?? ''}|${trade.stopPrice ?? ''}`,
    }))

  const rules = input.rules
    .filter((rule) => rule.enabled && (rule.binanceSymbol !== null || rule.coingeckoId !== null))
    .map((rule): BackgroundRule => ({
      id: rule.id,
      symbol: rule.symbol,
      kind: rule.kind,
      priceMode: rule.priceMode,
      level: rule.level,
      rangeLow: rule.rangeLow,
      rangeHigh: rule.rangeHigh,
      percent: rule.percent,
      percentDirection: rule.percentDirection,
      repeat: rule.repeat,
      cooldownMinutes: rule.cooldownMinutes,
      referencePrice: rule.referencePrice,
      lastPrice: rule.lastPrice,
      armed: rule.armed,
      lastFiredAt: rule.lastFiredAt,
      binanceSymbol: rule.binanceSymbol,
      coingeckoId: rule.coingeckoId,
      updatedAt: rule.updatedAt,
      priceKey: priceKeyFor(rule),
      note: rule.note,
    }))

  const monitoring = input.preferences.backgroundMonitoring
  const month = monthKey(input.now)
  const usage = input.usage
  const snapshot: BackgroundSnapshot = {
    version: 2,
    generatedAt: input.now,
    generation: input.generation ?? 1,
    locale: input.locale,
    provider: input.preferences.priceProvider,
    ...(monitoring ? { coingeckoKey: input.coingeckoKey } : {}),
    backgroundMonitoring: monitoring,
    windowsCloseBehavior: input.preferences.windowsCloseBehavior,
    staleMs: STALE_MS,
    quota: {
      month,
      webCoingeckoRequests: usage && usage.month === month ? usage.coingeckoRequests : 0,
      limit: COINGECKO_MONTHLY_LIMIT,
    },
    notification: input.notification,
    trades,
    rules,
  }
  return snapshot
}

export async function writeBackgroundSnapshot(snapshot: BackgroundSnapshot): Promise<void> {
  await writeNativeSnapshot(JSON.stringify(snapshot))
}

export function parseBackgroundEvents(raw: string): BackgroundEvent[] {
  if (!raw.trim()) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((entry) => {
      const result = backgroundEventSchema.safeParse(entry)
      return result.success ? [result.data] : []
    })
  } catch {
    return []
  }
}

export async function readBackgroundEvents(): Promise<BackgroundEvent[]> {
  return parseBackgroundEvents(await readNativeEvents())
}
