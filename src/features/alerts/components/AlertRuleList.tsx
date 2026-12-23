import {
  ArrowLeftRight,
  ArrowUpDown,
  Bell,
  Pause,
  Pencil,
  Play,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import type { PriceAlert } from '@/data/models/price'
import type { Trade } from '@/data/models/trade'
import { useI18n } from '@/i18n/I18nContext'
import type { Translator } from '@/i18n/translate'
import { formatDate, formatTime } from '@/lib/dates'
import { formatPercent, formatPrice } from '@/lib/format'
import { cn } from '@/lib/cn'
import { isWatchableTrade } from '@/market/tradeEligibility'
import { priceKeyFor, STALE_MS, type ProviderPrice } from '@/market/types'
import { Chip } from '@/ui/components/Chip'
import { EmptyState } from '@/ui/components/EmptyState'
import { IconButton } from '@/ui/components/IconButton'

export interface AlertRuleListProps {
  rules: readonly PriceAlert[]
  trades: readonly Trade[]
  prices: ReadonlyMap<string, ProviderPrice>
  onEdit: (rule: PriceAlert) => void
  onDelete: (rule: PriceAlert) => void
  onDeleteTrade: (trade: Trade) => void
  onToggle: (rule: PriceAlert) => void
  onEditTrade: (trade: Trade) => void
}

function repeatLabel(rule: PriceAlert, t: Translator): string {
  if (rule.repeat === 'cross-back') return t('alerts.form.repeats.crossBack')
  if (rule.repeat === 'cooldown') return t('alerts.form.repeats.cooldown')
  return t('alerts.form.repeats.once')
}

function lastFiredLabel(rule: PriceAlert, t: Translator): string {
  if (rule.lastFiredAt === null) return t('alerts.rules.neverFired')
  return t('alerts.rules.lastFired', {
    time: `${formatDate(rule.lastFiredAt)} · ${formatTime(rule.lastFiredAt)}`,
  })
}

function tradePriceUnavailable(trade: Trade): boolean {
  if (trade.market !== 'crypto') return true
  return trade.binanceSymbol === null && trade.coingeckoId === null
}

function tradeSummary(trade: Trade, t: Translator): string {
  const target = trade.targetPrice === null ? null : formatPrice(trade.targetPrice)
  const stop = trade.stopPrice === null ? null : formatPrice(trade.stopPrice)
  if (target !== null && stop !== null) {
    return t('alerts.rules.tradeLevels', { target, stop })
  }
  if (target !== null) return t('alerts.rules.tradeTarget', { level: target })
  if (stop !== null) return t('alerts.rules.tradeStop', { level: stop })
  return ''
}

function ruleModeLabel(rule: PriceAlert, t: Translator): string {
  if (rule.kind === 'percent') {
    if (rule.percentDirection === 'down') return t('alerts.form.directions.down')
    if (rule.percentDirection === 'both') return t('alerts.form.directions.both')
    return t('alerts.form.directions.up')
  }
  if (rule.priceMode === 'below') return t('alerts.form.modes.below')
  if (rule.priceMode === 'crossing') return t('alerts.form.modes.crossing')
  if (rule.priceMode === 'range') return t('alerts.form.modes.range')
  return t('alerts.form.modes.above')
}

function ruleCaption(rule: PriceAlert, t: Translator): string {
  if (rule.kind === 'percent') return t('alerts.form.percent')
  if (rule.priceMode === 'range') return t('alerts.form.modes.range')
  return t('alerts.form.level')
}

function ruleValue(rule: PriceAlert, t: Translator): string {
  if (rule.kind === 'percent') {
    return rule.percent === null ? '—' : formatPercent(rule.percent)
  }
  if (rule.priceMode === 'range') {
    const low = rule.rangeLow === null ? '—' : formatPrice(rule.rangeLow)
    const high = rule.rangeHigh === null ? '—' : formatPrice(rule.rangeHigh)
    return t('alerts.rules.rangeValue', { low, high })
  }
  return rule.level === null ? '—' : formatPrice(rule.level)
}

function ruleIcon(rule: PriceAlert): ReactNode {
  if (rule.kind === 'percent') {
    if (rule.percentDirection === 'down') return <TrendingDown />
    if (rule.percentDirection === 'both') return <ArrowUpDown />
    return <TrendingUp />
  }
  if (rule.priceMode === 'below') return <TrendingDown />
  if (rule.priceMode === 'crossing') return <ArrowLeftRight />
  if (rule.priceMode === 'range') return <ArrowUpDown />
  return <TrendingUp />
}

function distancePercent(rule: PriceAlert, price: number): number | null {
  if (price <= 0) return null
  if (rule.kind === 'percent') {
    if (rule.referencePrice === null || rule.percent === null) return null
    const targets: number[] = []
    if (rule.percentDirection !== 'down')
      targets.push(rule.referencePrice * (1 + rule.percent / 100))
    if (rule.percentDirection !== 'up') targets.push(rule.referencePrice * (1 - rule.percent / 100))
    if (targets.length === 0) return null
    const nearest = Math.min(...targets.map((target) => Math.abs(target - price)))
    return (nearest / price) * 100
  }
  if (rule.priceMode === 'range') {
    if (rule.rangeLow === null || rule.rangeHigh === null) return null
    if (price < rule.rangeLow) return ((rule.rangeLow - price) / price) * 100
    if (price > rule.rangeHigh) return ((price - rule.rangeHigh) / price) * 100
    return 0
  }
  if (rule.level === null) return null
  return (Math.abs(rule.level - price) / price) * 100
}

function tradeDistancePercent(trade: Trade, price: number): number | null {
  const level = trade.targetPrice ?? trade.stopPrice
  if (level === null || price <= 0) return null
  return (Math.abs(level - price) / price) * 100
}

interface CurrentPriceProps {
  price: number | null
  distance: number | null
  stale: boolean
}

function CurrentPrice({ price, distance, stale }: CurrentPriceProps) {
  const { t } = useI18n()
  if (price === null) return null
  return (
    <div className="shrink-0 text-end">
      <p className={cn('type-label', stale ? 'text-warning' : 'text-on-surface-variant')}>
        {stale ? t('alerts.rules.stale') : t('alerts.rules.current')}
      </p>
      <p className="tabular text-sm font-medium text-on-surface" dir="ltr">
        {formatPrice(price)}
      </p>
      {distance === null || stale ? null : (
        <p className="tabular text-2xs text-on-surface-variant">
          {t('alerts.rules.distance', { percent: formatPercent(distance) })}
        </p>
      )}
    </div>
  )
}

export function AlertRuleList({
  rules,
  trades,
  prices,
  onEdit,
  onDelete,
  onDeleteTrade,
  onToggle,
  onEditTrade,
}: AlertRuleListProps) {
  const { t } = useI18n()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const tradeRows = trades.filter(isWatchableTrade)

  if (rules.length === 0 && tradeRows.length === 0) {
    return (
      <EmptyState
        icon={<Bell />}
        title={t('alerts.rules.emptyTitle')}
        description={t('alerts.rules.emptyDescription')}
      />
    )
  }

  return (
    <ul className="flex flex-col gap-2">
      {rules.map((rule) => {
        const quote = prices.get(priceKeyFor(rule))
        const marketPrice = quote?.price ?? null
        const stale = quote !== undefined && now - quote.fetchedAt >= STALE_MS
        const mode = ruleModeLabel(rule, t)
        const value = ruleValue(rule, t)
        const actionParams = { symbol: rule.symbol, mode, value }
        return (
          <li key={rule.id} className="min-w-0">
            <article
              aria-label={t('alerts.rules.ruleCardAria', actionParams)}
              className={cn('glass-sub flex flex-col gap-2 p-4', !rule.enabled && 'opacity-60')}
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-app-xs border [&>svg]:size-4',
                    rule.enabled
                      ? 'border-primary-line bg-primary-surface text-primary'
                      : 'border-outline-variant glass-tint text-on-surface-variant',
                  )}
                >
                  {ruleIcon(rule)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-on-surface">{rule.symbol}</p>
                    <Chip>{mode}</Chip>
                    {rule.enabled ? null : <Chip>{t('alerts.rules.paused')}</Chip>}
                  </div>
                  <p className="mt-1 truncate text-2xs text-on-surface-variant">
                    {t('alerts.rules.repeat', { mode: repeatLabel(rule, t) })}
                  </p>
                </div>
                <div className="-me-2 flex h-10 shrink-0 items-center gap-0.5">
                  <IconButton
                    label={
                      rule.enabled
                        ? t('alerts.rules.pauseAria', actionParams)
                        : t('alerts.rules.resumeAria', actionParams)
                    }
                    size="sm"
                    onClick={() => onToggle(rule)}
                  >
                    {rule.enabled ? <Pause /> : <Play />}
                  </IconButton>
                  <IconButton
                    label={t('alerts.rules.editAria', actionParams)}
                    size="sm"
                    onClick={() => onEdit(rule)}
                  >
                    <Pencil />
                  </IconButton>
                  <IconButton
                    label={t('alerts.rules.deleteAria', actionParams)}
                    size="sm"
                    onClick={() => onDelete(rule)}
                  >
                    <Trash2 />
                  </IconButton>
                </div>
              </div>

              <div className="flex items-end justify-between gap-3 border-t border-outline-soft pt-2 ps-11">
                <div className="min-w-0">
                  <p className="type-label text-on-surface-variant">{ruleCaption(rule, t)}</p>
                  <p className="tabular truncate text-base font-semibold text-on-surface" dir="ltr">
                    {value}
                  </p>
                </div>
                <CurrentPrice
                  price={marketPrice}
                  distance={marketPrice === null ? null : distancePercent(rule, marketPrice)}
                  stale={stale}
                />
              </div>

              <p className="flex flex-wrap items-center gap-x-2 ps-11 text-2xs text-on-surface-variant">
                <span>{lastFiredLabel(rule, t)}</span>
                {rule.referencePrice === null ? null : (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t('alerts.rules.reference', { price: formatPrice(rule.referencePrice) })}
                    </span>
                  </>
                )}
              </p>
              {rule.note?.trim() ? (
                <p className="ps-11 text-xs break-words text-on-surface-variant [overflow-wrap:anywhere]">
                  {rule.note.trim()}
                </p>
              ) : null}
            </article>
          </li>
        )
      })}

      {tradeRows.map((trade) => {
        const quote = prices.get(priceKeyFor(trade))
        const marketPrice = quote?.price ?? null
        const stale = quote !== undefined && now - quote.fetchedAt >= STALE_MS
        const tradeDirection =
          trade.direction === 'short' ? t('direction.short') : t('direction.long')
        const openedDate = formatDate(trade.openedAt)
        const tradeActionParams = {
          symbol: trade.symbol,
          direction: tradeDirection,
          date: openedDate,
        }
        return (
          <li key={trade.id} className="min-w-0">
            <article
              aria-label={t('alerts.rules.tradeCardAria', tradeActionParams)}
              className="glass-sub flex flex-col gap-2 p-4"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-app-xs border border-outline-variant glass-tint text-on-surface-variant [&>svg]:size-4"
                >
                  {trade.direction === 'short' ? <TrendingDown /> : <TrendingUp />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-on-surface">{trade.symbol}</p>
                    <Chip>{t('alerts.rules.tradeBadge')}</Chip>
                  </div>
                  <p className="mt-1 text-2xs text-on-surface-variant">{tradeDirection}</p>
                </div>
                <div className="-me-2 flex h-10 shrink-0 items-center gap-0.5">
                  <IconButton
                    label={t('alerts.rules.tradeEditAria', tradeActionParams)}
                    size="sm"
                    onClick={() => onEditTrade(trade)}
                  >
                    <Pencil />
                  </IconButton>
                  <IconButton
                    label={t('alerts.rules.tradeDeleteAria', tradeActionParams)}
                    size="sm"
                    onClick={() => onDeleteTrade(trade)}
                  >
                    <Trash2 />
                  </IconButton>
                </div>
              </div>

              <div className="flex items-end justify-between gap-3 border-t border-outline-soft pt-2 ps-11">
                <p className="min-w-0 text-sm font-medium text-on-surface" dir="ltr">
                  {tradeSummary(trade, t)}
                </p>
                <CurrentPrice
                  price={marketPrice}
                  distance={marketPrice === null ? null : tradeDistancePercent(trade, marketPrice)}
                  stale={stale}
                />
              </div>

              {tradePriceUnavailable(trade) ? (
                <p className="ps-11 text-2xs text-on-surface-variant">
                  {t('alerts.rules.priceUnavailable')}
                </p>
              ) : null}
            </article>
          </li>
        )
      })}
    </ul>
  )
}
