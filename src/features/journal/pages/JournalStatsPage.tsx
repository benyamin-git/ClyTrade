import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { buildEquityCurve, calculateJournalStats } from '@/calculations/journalStats'
import { listTrades } from '@/data/repositories/trades.repo'
import { useLiveData } from '@/data/useLiveData'
import { FilterBar } from '@/features/filters/FilterBar'
import { activeGroupCount } from '@/features/filters/filterUtils'
import { useFilterState } from '@/features/filters/useFilterState'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import {
  formatChartDate,
  formatDate,
  isWithinRange,
  TIME_RANGES,
  type TimeRange,
} from '@/lib/dates'
import { formatCompact, formatCurrency, formatNumber } from '@/lib/format'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { EmptyState } from '@/ui/components/EmptyState'
import { QueryState } from '@/ui/components/QueryState'
import { SegmentedControl } from '@/ui/components/SegmentedControl'
import { Stat, type StatTone } from '@/ui/components/Stat'
import { ViewportPage } from '@/ui/layout/ViewportPage'
import { JournalFilterSheet } from '../components/JournalFilterSheet'
import {
  DEFAULT_TRADE_FILTERS,
  filterTrades,
  TRADE_FILTER_GROUPS,
  tradeNumericBounds,
  tradeStrategyOptions,
  tradeTagOptions,
} from '../logic/tradeFilters'
import { toTradeRows } from '../logic/tradeRows'

const overviewLinkClass =
  'state-layer inline-flex h-control shrink-0 items-center justify-center rounded-app-sm border border-outline px-3 text-sm font-semibold whitespace-nowrap text-on-surface transition-colors'

const tooltipStyle = {
  backgroundColor: 'var(--md-sys-color-surface-container-high)',
  border: '1px solid var(--md-sys-color-outline-variant)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--md-sys-color-on-surface)',
} as const

const tooltipItemStyle = {
  color: 'var(--md-sys-color-on-surface)',
} as const

function statTone(value: number | null): StatTone {
  if (value === null || value === 0) return 'default'
  return value > 0 ? 'profit' : 'loss'
}

function moneyClass(value: number | null): string {
  if (value === null || value === 0) return 'text-on-surface'
  return value > 0 ? 'text-profit' : 'text-loss'
}

export function JournalStatsPage() {
  const { preferences } = usePreferences()
  const { t } = useI18n()
  const [range, setRange] = useState<TimeRange>(preferences.defaultTimeRange)
  const [sheetOpen, setSheetOpen] = useState(false)
  const { filters, patch, reset } = useFilterState(DEFAULT_TRADE_FILTERS)
  const query = useLiveData(() => listTrades())
  const trades = query.status === 'ready' ? query.data : null

  const allRows = useMemo(
    () => toTradeRows(trades ?? [], preferences.feesInRisk),
    [trades, preferences.feesInRisk],
  )

  const filteredRows = useMemo(
    () => filterTrades(allRows, { ...filters, status: 'all' }),
    [allRows, filters],
  )

  const closedRows = useMemo(
    () => filteredRows.filter((row) => row.trade.exitPrice !== null && row.trade.closedAt !== null),
    [filteredRows],
  )

  const rows = useMemo(
    () =>
      closedRows.filter(
        (row) => row.trade.closedAt !== null && isWithinRange(row.trade.closedAt, range),
      ),
    [closedRows, range],
  )

  const openRows = useMemo(
    () => filteredRows.filter((row) => row.trade.exitPrice === null),
    [filteredRows],
  )

  const statsRows = useMemo(
    () => [
      ...rows.map((row) => ({
        netPnl: row.metrics?.netPnl ?? null,
        rMultiple: row.metrics?.rMultiple ?? null,
        closedAt: row.trade.closedAt,
      })),
      ...openRows.map(() => ({ netPnl: null, rMultiple: null, closedAt: null })),
    ],
    [rows, openRows],
  )

  const stats = useMemo(() => calculateJournalStats(statsRows), [statsRows])
  const curve = useMemo(() => buildEquityCurve(statsRows), [statsRows])
  const pnlBars = useMemo(
    () => curve.map((point, index) => ({ index: index + 1, pnl: point.pnl })),
    [curve],
  )

  const rangeIsDefault = range === preferences.defaultTimeRange
  const activeCount = activeGroupCount(filters, TRADE_FILTER_GROUPS) + (rangeIsDefault ? 0 : 1)
  const tagOptions = useMemo(() => tradeTagOptions(trades ?? []), [trades])
  const strategyOptions = useMemo(() => tradeStrategyOptions(trades ?? []), [trades])
  const bounds = useMemo(() => tradeNumericBounds(allRows), [allRows])

  function handleReset() {
    reset()
    setRange(preferences.defaultTimeRange)
  }

  const currency = preferences.currency
  const firstPoint = curve[0]
  const lastPoint = curve[curve.length - 1]
  const curveRange =
    firstPoint && lastPoint
      ? firstPoint.t === lastPoint.t
        ? formatDate(firstPoint.t)
        : `${formatDate(firstPoint.t)} – ${formatDate(lastPoint.t)}`
      : null

  if (query.status !== 'ready') {
    return (
      <ViewportPage className="gap-4 overflow-y-auto">
        <QueryState status={query.status} onRetry={query.retry} />
      </ViewportPage>
    )
  }

  const overviewLink = (
    <a href="#/journal/overview" className={overviewLinkClass}>
      {t('journal.stats.overviewCta')}
    </a>
  )

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <FilterBar
        activeCount={activeCount}
        onOpenFilters={() => setSheetOpen(true)}
        trailing={
          <span className="text-xs text-on-surface-variant">
            {t('journal.stats.closedOpen', { closed: stats.closed, open: stats.open })}
          </span>
        }
      />

      <div className="flex w-full sm:w-auto sm:self-start">
        <SegmentedControl
          value={range}
          options={TIME_RANGES.map((id) => ({ value: id, label: t(`timeRange.${id}`) }))}
          onChange={setRange}
          ariaLabel={t('filters.sections.timeRange')}
          size="sm"
          fullWidth
        />
      </div>

      {stats.closed === 0 ? (
        <Card variant="glass-sub" className="flex-1">
          {allRows.length === 0 ? (
            <EmptyState
              title={t('journal.emptyTitle')}
              description={t('journal.emptyDescription')}
              action={overviewLink}
            />
          ) : activeCount > 0 && filteredRows.length === 0 ? (
            <EmptyState
              title={t('filters.noMatchTitle')}
              description={t('filters.noMatchDescription')}
              action={
                <Button size="sm" variant="outlined" onClick={handleReset}>
                  {t('filters.clearAll')}
                </Button>
              }
            />
          ) : openRows.length > 0 && closedRows.length === 0 ? (
            <EmptyState
              title={t('journal.stats.openOnlyTitle')}
              description={t('journal.stats.openOnlyDescription')}
              action={overviewLink}
            />
          ) : (
            <EmptyState
              title={t('journal.stats.emptyTitle')}
              description={t('journal.stats.emptyDescription')}
              action={overviewLink}
            />
          )}
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <section
            className="glass-panel flex flex-wrap items-end justify-between gap-x-6 gap-y-4 p-4"
            data-testid="journal-hero"
          >
            <Stat
              label={t('journal.stats.netPnl')}
              value={formatCurrency(stats.netPnl, currency)}
              tone={statTone(stats.netPnl)}
              size="lg"
            />
            <p className="type-label text-on-surface-variant">
              {t(`journal.stats.period.${range}`)}
            </p>
          </section>

          <Card
            variant="glass-sub"
            title={t('journal.stats.equityCurve')}
            actions={
              <div className="flex items-center gap-2">
                <span className="text-xs text-on-surface-variant">
                  {t(`journal.stats.period.${range}`)}
                </span>
                <span className={cn('tabular text-sm font-semibold', moneyClass(stats.netPnl))}>
                  {formatCurrency(stats.netPnl, currency)}
                </span>
              </div>
            }
          >
            <div
              className="h-80 p-3 sm:h-96"
              dir="ltr"
              role="img"
              aria-label={t('journal.stats.equityCurve')}
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curve} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--md-sys-color-primary)"
                        stopOpacity={0.35}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--md-sys-color-primary)"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--md-sys-color-outline-variant)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="t"
                    tickFormatter={(value) => formatChartDate(Number(value))}
                    tick={{ fill: 'var(--md-sys-color-on-surface-variant)', fontSize: 11 }}
                    stroke="var(--md-sys-color-outline-variant)"
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={(value) => formatCompact(Number(value))}
                    tick={{ fill: 'var(--md-sys-color-on-surface-variant)', fontSize: 11 }}
                    stroke="var(--md-sys-color-outline-variant)"
                    width={52}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    itemStyle={tooltipItemStyle}
                    labelFormatter={(value) => formatChartDate(Number(value))}
                    formatter={(value) => [
                      formatCurrency(Number(value), currency),
                      t('journal.stats.cumulativePnl'),
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="equity"
                    stroke="var(--md-sys-color-primary)"
                    strokeWidth={2}
                    fill="url(#equityFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <table className="sr-only">
              <caption>{t('journal.stats.equityCurve')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('journal.columns.closed')}</th>
                  <th scope="col">{t('journal.stats.cumulativePnl')}</th>
                </tr>
              </thead>
              <tbody>
                {curve.map((point, index) => (
                  <tr key={`${point.t}-${index}`}>
                    <td>{formatDate(point.t)}</td>
                    <td>{formatCurrency(point.equity, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <footer className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-outline-variant/50 px-4 py-2 text-xs text-on-surface-variant">
              <span>
                {t('journal.stats.closedOpen', {
                  closed: stats.closed,
                  open: stats.open,
                })}
              </span>
              {curveRange ? <span>{curveRange}</span> : null}
            </footer>
          </Card>

          <Card variant="glass-sub">
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 p-4 sm:grid-cols-5">
              <Stat
                label={t('journal.stats.winRate')}
                value={
                  stats.winRatePercent === null
                    ? '—'
                    : `${formatNumber(stats.winRatePercent, { maximumFractionDigits: 1 })}%`
                }
                hint={t('journal.stats.winRateHint', {
                  breakEven: stats.breakEven,
                  losses: stats.losses,
                  wins: stats.wins,
                })}
              />
              <Stat
                label={t('journal.stats.profitFactor')}
                value={
                  stats.profitFactor === null
                    ? '—'
                    : formatNumber(stats.profitFactor, { maximumFractionDigits: 2 })
                }
                tone={statTone(stats.profitFactor)}
              />
              <Stat
                label={t('journal.stats.averageR')}
                value={
                  stats.averageR === null
                    ? '—'
                    : t('journal.rValue', {
                        value: formatNumber(stats.averageR, { maximumFractionDigits: 2 }),
                      })
                }
                tone={statTone(stats.averageR)}
                hint={t('journal.stats.averageRHint')}
              />
              <Stat
                label={t('journal.stats.averageWinLoss')}
                value={
                  <>
                    <span className={moneyClass(stats.averageWin)}>
                      {stats.averageWin === null ? '—' : formatCurrency(stats.averageWin, currency)}
                    </span>
                    <span className="text-on-surface-variant"> / </span>
                    <span className={moneyClass(stats.averageLoss)}>
                      {stats.averageLoss === null
                        ? '—'
                        : formatCurrency(stats.averageLoss, currency)}
                    </span>
                  </>
                }
                hint={t('journal.stats.closedTrades', { count: stats.closed })}
                wrap
              />
              <Stat
                label={t('journal.stats.bestWorst')}
                value={
                  <>
                    <span className={moneyClass(stats.bestTrade)}>
                      {stats.bestTrade === null ? '—' : formatCurrency(stats.bestTrade, currency)}
                    </span>
                    <span className="text-on-surface-variant"> / </span>
                    <span className={moneyClass(stats.worstTrade)}>
                      {stats.worstTrade === null ? '—' : formatCurrency(stats.worstTrade, currency)}
                    </span>
                  </>
                }
                hint={t('journal.stats.closedTradesLabel')}
                wrap
              />
            </div>
          </Card>

          <Card
            variant="glass-sub"
            title={t('journal.stats.pnlPerTrade')}
            actions={
              <span className="text-xs text-on-surface-variant">
                {t('journal.stats.tradeRange', {
                  start: 1,
                  end: pnlBars.length,
                })}
              </span>
            }
          >
            <div
              className="h-72 p-3"
              dir="ltr"
              role="img"
              aria-label={t('journal.stats.pnlPerTrade')}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pnlBars} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--md-sys-color-outline-variant)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="index"
                    tick={{ fill: 'var(--md-sys-color-on-surface-variant)', fontSize: 11 }}
                    stroke="var(--md-sys-color-outline-variant)"
                  />
                  <YAxis
                    tickFormatter={(value) => formatCompact(Number(value))}
                    tick={{ fill: 'var(--md-sys-color-on-surface-variant)', fontSize: 11 }}
                    stroke="var(--md-sys-color-outline-variant)"
                    width={52}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    itemStyle={tooltipItemStyle}
                    labelFormatter={(value) =>
                      t('journal.stats.tradeNumber', { index: String(value) })
                    }
                    formatter={(value) => [
                      formatCurrency(Number(value), currency),
                      t('calc.feesPnl.netPnl'),
                    ]}
                    cursor={{ fill: 'var(--md-sys-color-on-surface)', fillOpacity: 0.05 }}
                  />
                  <Bar dataKey="pnl" radius={[2, 2, 0, 0]}>
                    {pnlBars.map((bar) => (
                      <Cell
                        key={bar.index}
                        fill={bar.pnl >= 0 ? 'var(--app-color-profit)' : 'var(--app-color-loss)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="sr-only">
              <caption>{t('journal.stats.pnlPerTrade')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('journal.stats.tradeNumber', { index: '' })}</th>
                  <th scope="col">{t('calc.feesPnl.netPnl')}</th>
                </tr>
              </thead>
              <tbody>
                {pnlBars.map((bar) => (
                  <tr key={bar.index}>
                    <td>{t('journal.stats.tradeNumber', { index: bar.index })}</td>
                    <td>{formatCurrency(bar.pnl, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      <JournalFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onChange={patch}
        onReset={handleReset}
        tagOptions={tagOptions}
        strategyOptions={strategyOptions}
        bounds={bounds}
        variant="stats"
        timeRange={{ value: range, isDefault: rangeIsDefault, onChange: setRange }}
      />
    </ViewportPage>
  )
}
