import type { PriceAlert } from '@/data/models/price'
import type { Trade } from '@/data/models/trade'

export type TradeAlertKind = 'target' | 'stop' | 'gap' | 'stale' | 'conflict'
export type RuleAlertKind = 'level' | 'percent' | 'stale'

type TradeConfigSource = Pick<Trade, 'direction' | 'targetPrice' | 'stopPrice'>
type TradeKeySource = TradeConfigSource & Pick<Trade, 'id'>
type RuleConfigSource = Pick<
  PriceAlert,
  | 'kind'
  | 'priceMode'
  | 'level'
  | 'rangeLow'
  | 'rangeHigh'
  | 'percent'
  | 'percentDirection'
  | 'updatedAt'
>
type RuleKeySource = RuleConfigSource & Pick<PriceAlert, 'id' | 'lastFiredAt' | 'armed'>

export function tradeConfigKey(trade: TradeConfigSource): string {
  return `${trade.direction}|${trade.targetPrice ?? ''}|${trade.stopPrice ?? ''}`
}

export function ruleConfigKey(rule: RuleConfigSource): string {
  return `${rule.kind}|${rule.priceMode ?? ''}|${rule.level ?? ''}|${rule.rangeLow ?? ''}|${rule.rangeHigh ?? ''}|${rule.percent ?? ''}|${rule.percentDirection ?? ''}|${rule.updatedAt}`
}

export function ruleEventLevel(
  rule: Pick<PriceAlert, 'kind' | 'priceMode' | 'level'>,
): number | null {
  if (rule.kind !== 'price') return null
  if (rule.priceMode === 'range') return null
  return rule.level
}

export function tradeDedupeKey(
  trade: TradeKeySource,
  kind: TradeAlertKind,
  level: number | null,
  price?: number | null,
): string {
  const eventLevel = kind === 'stale' ? null : level
  const base = `trade:${trade.id}:${kind}:${eventLevel ?? ''}:${trade.direction}:${tradeConfigKey(trade)}`
  return kind === 'stale' ? `${base}:${price ?? ''}` : base
}

export function ruleDedupeKey(
  rule: RuleKeySource,
  kind: RuleAlertKind,
  level: number | null = kind === 'stale' ? null : ruleEventLevel(rule),
): string {
  const eventLevel = kind === 'stale' ? null : level
  return `rule:${rule.id}:${kind}:${eventLevel ?? ''}:${ruleConfigKey(rule)}|${rule.lastFiredAt ?? ''}|${rule.armed}`
}
