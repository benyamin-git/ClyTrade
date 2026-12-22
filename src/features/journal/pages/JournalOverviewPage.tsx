import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import type { Trade } from '@/data/models/trade'
import { deleteTrade, listTrades } from '@/data/repositories/trades.repo'
import { useLiveData } from '@/data/useLiveData'
import { FilterBar } from '@/features/filters/FilterBar'
import { activeGroupCount } from '@/features/filters/filterUtils'
import { useFilterState } from '@/features/filters/useFilterState'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import type { TranslationKey } from '@/i18n/types'
import { cn } from '@/lib/cn'
import { formatCurrency, formatNumber } from '@/lib/format'
import { usePrices } from '@/market/usePrices'
import { priceKeyFor, type MarketRef } from '@/market/types'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { EmptyState } from '@/ui/components/EmptyState'
import { QueryState } from '@/ui/components/QueryState'
import { SegmentedControl } from '@/ui/components/SegmentedControl'
import { Sheet } from '@/ui/components/Sheet'
import { SortButton, SortSheet } from '@/ui/components/SortSheet'
import { VIEWPORT_CARD_MIN_HEIGHT, ViewportPage } from '@/ui/layout/ViewportPage'
import { JournalFilterSheet } from '../components/JournalFilterSheet'
import { JournalTradeList } from '../components/JournalTradeList'
import { TradeFormSheet } from '../components/TradeFormSheet'
import { calculateJournalSnapshot } from '../logic/journalSnapshot'
import {
  DEFAULT_TRADE_SORT,
  TRADE_SORT_FIELDS,
  sortTradeRows,
  tradeSortDirection,
  type TradeSort,
  type TradeSortField,
} from '../logic/tradeSort'
import {
  DEFAULT_TRADE_FILTERS,
  TRADE_FILTER_GROUPS,
  filterTrades,
  tradeNumericBounds,
  tradeStrategyOptions,
  tradeTagOptions,
} from '../logic/tradeFilters'
import { toTradeRows } from '../logic/tradeRows'

const TRADE_SORT_LABEL_KEYS: Record<TradeSortField, TranslationKey> = {
  opened: 'fields.opened',
  closed: 'fields.closed',
  netPnl: 'journal.columns.netPnl',
  rMultiple: 'filters.rMultiple',
  duration: 'filters.duration',
  fees: 'journal.columns.fees',
  symbol: 'fields.symbol',
  strategy: 'fields.strategy',
}

interface SnapshotKpiProps {
  label: string
  value: string
  hint: ReactNode
  tone?: 'default' | 'profit' | 'loss'
}

function SnapshotKpi({ label, value, hint, tone = 'default' }: SnapshotKpiProps) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="type-label text-on-surface-variant">{label}</span>
      <span
        className={cn(
          'tabular text-xl font-bold',
          tone === 'profit' && 'text-profit',
          tone === 'loss' && 'text-loss',
        )}
      >
        {value}
      </span>
      <span className="text-2xs text-on-surface-variant">{hint}</span>
    </div>
  )
}

function pnlTone(value: number): 'default' | 'profit' | 'loss' {
  if (value === 0) return 'default'
  return value > 0 ? 'profit' : 'loss'
}

export function JournalOverviewPage() {
  const { preferences } = usePreferences()
  const { t } = useI18n()
  const query = useLiveData(() => listTrades())
  const trades = query.status === 'ready' ? query.data : null
  const rows = useMemo(
    () => toTradeRows(trades ?? [], preferences.feesInRisk),
    [trades, preferences.feesInRisk],
  )
  const priceRefs = useMemo<MarketRef[]>(
    () =>
      (trades ?? [])
        .filter(
          (trade) =>
            trade.exitPrice === null &&
            trade.market === 'crypto' &&
            (trade.binanceSymbol !== null || trade.coingeckoId !== null),
        )
        .map((trade) => ({
          key: priceKeyFor(trade),
          symbol: trade.symbol,
          binanceSymbol: trade.binanceSymbol,
          coingeckoId: trade.coingeckoId,
        })),
    [trades],
  )
  const { prices } = usePrices(priceRefs, 'journal')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const { filters, patch, reset } = useFilterState(DEFAULT_TRADE_FILTERS)
  const [sort, setSort] = useState<TradeSort>(DEFAULT_TRADE_SORT)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)
  const [form, setForm] = useState<{ trade: Trade | null } | null>(null)
  const [deleting, setDeleting] = useState<Trade | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  function openDelete(trade: Trade) {
    setDeleteError(null)
    setDeleting(trade)
  }

  function closeDelete() {
    if (deleteBusy) return
    setDeleting(null)
    setDeleteError(null)
  }

  async function confirmDelete() {
    const trade = deleting
    if (!trade || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await deleteTrade(trade.id)
      setDeleting(null)
    } catch {
      setDeleteError(t('journal.deleteFailed'))
    } finally {
      setDeleteBusy(false)
    }
  }

  const snapshot = useMemo(() => calculateJournalSnapshot(rows), [rows])
  const otherFiltered = useMemo(
    () => filterTrades(rows, { ...filters, status: 'all' }),
    [rows, filters],
  )
  const statusCounts = useMemo(
    () => ({
      all: otherFiltered.length,
      open: otherFiltered.filter((row) => row.trade.exitPrice === null).length,
      closed: otherFiltered.filter((row) => row.trade.exitPrice !== null).length,
    }),
    [otherFiltered],
  )
  const filtered = useMemo(() => filterTrades(rows, filters), [rows, filters])
  const sortedFiltered = useMemo(
    () => sortTradeRows(filtered, sort, prices, now),
    [filtered, sort, prices, now],
  )
  const sortOptions = TRADE_SORT_FIELDS.map((field) => ({
    value: field,
    label: t(TRADE_SORT_LABEL_KEYS[field]),
  }))

  function changeSortField(field: TradeSortField) {
    setSort((current) =>
      current.field === field ? current : { field, direction: tradeSortDirection(field) },
    )
  }

  const activeCount = activeGroupCount(filters, TRADE_FILTER_GROUPS)
  const tagOptions = useMemo(() => tradeTagOptions(trades ?? []), [trades])
  const strategyOptions = useMemo(() => tradeStrategyOptions(trades ?? []), [trades])
  const bounds = useMemo(() => tradeNumericBounds(rows), [rows])
  const currency = preferences.currency
  const stats = snapshot.stats

  const openRiskHint = (
    <>
      <span className="block">
        {t('journal.snapshot.positions', { count: snapshot.openPositions })}
      </span>
      {snapshot.openWithoutStop > 0 ? (
        <span className="block">
          {t('journal.snapshot.withoutStop', { count: snapshot.openWithoutStop })}
        </span>
      ) : null}
    </>
  )

  if (query.status !== 'ready') {
    return (
      <ViewportPage className="mx-auto w-full max-w-[1120px] gap-6 overflow-y-auto">
        <QueryState status={query.status} onRetry={query.retry} />
      </ViewportPage>
    )
  }

  return (
    <ViewportPage className="mx-auto w-full max-w-[1120px] gap-6 overflow-y-auto">
      <FilterBar
        activeCount={activeCount}
        onOpenFilters={() => setSheetOpen(true)}
        trailing={
          <Button size="sm" icon={<Plus />} onClick={() => setForm({ trade: null })}>
            {t('journal.addTrade')}
          </Button>
        }
      />

      <Card
        variant="glass"
        className="shrink-0"
        title={t('journal.snapshot.allTrades')}
        actions={
          <span className="text-2xs text-on-surface-variant">
            {t('journal.snapshot.total', { count: stats.trades })}
          </span>
        }
      >
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 p-4 sm:grid-cols-4">
          <SnapshotKpi
            label={t('calc.feesPnl.netPnl')}
            value={formatCurrency(stats.netPnl, currency)}
            hint={t('journal.snapshot.closedCount', { count: stats.closed })}
            tone={pnlTone(stats.netPnl)}
          />
          <SnapshotKpi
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
          <SnapshotKpi
            label={t('journal.stats.averageR')}
            value={
              stats.averageR === null
                ? '—'
                : t('journal.rValue', {
                    value: formatNumber(stats.averageR, { maximumFractionDigits: 2 }),
                  })
            }
            hint={t('journal.snapshot.averageRHint')}
          />
          <SnapshotKpi
            label={t('journal.snapshot.openRisk')}
            value={formatCurrency(snapshot.openRisk, currency)}
            hint={openRiskHint}
          />
        </div>
      </Card>

      <div className="w-full shrink-0 sm:max-w-[480px]">
        <SegmentedControl
          value={filters.status}
          onChange={(status) => patch({ status })}
          ariaLabel={t('journal.statusFilter')}
          fullWidth
          options={[
            { value: 'all', label: `${t('common.all')} ${statusCounts.all}` },
            { value: 'open', label: `${t('status.open')} ${statusCounts.open}` },
            { value: 'closed', label: `${t('status.closed')} ${statusCounts.closed}` },
          ]}
        />
      </div>

      <section
        aria-label={t('journal.snapshot.recentTrades')}
        data-testid="journal-trades"
        className={cn(
          'flex flex-col gap-2',
          filtered.length > 0 && 'shrink-0',
          filtered.length > 0 && VIEWPORT_CARD_MIN_HEIGHT,
        )}
      >
        <header className="flex min-h-12 items-center gap-3 px-1">
          <h2 className="type-label min-w-0 truncate text-on-surface-variant">
            {t('journal.snapshot.recentTrades')}
          </h2>
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-app-xs border border-outline-variant glass-tint px-2 text-2xs font-medium tabular-nums text-on-surface-variant">
            {filtered.length}
          </span>
          <SortButton
            className="ms-auto"
            fieldLabel={t(TRADE_SORT_LABEL_KEYS[sort.field])}
            direction={sort.direction}
            onClick={() => setSortOpen(true)}
          />
        </header>
        {filtered.length > 0 ? (
          <JournalTradeList
            rows={sortedFiltered}
            currency={currency}
            prices={prices}
            now={now}
            onEdit={(trade) => setForm({ trade })}
            onDelete={openDelete}
          />
        ) : (
          <div className="glass-sub">
            {rows.length === 0 ? (
              <EmptyState
                title={t('journal.emptyTitle')}
                description={t('journal.emptyDescription')}
                action={
                  <Button size="sm" icon={<Plus />} onClick={() => setForm({ trade: null })}>
                    {t('journal.addTrade')}
                  </Button>
                }
              />
            ) : (
              <EmptyState
                title={t('filters.noMatchTitle')}
                description={t('filters.noMatchDescription')}
                action={
                  <Button size="sm" variant="outlined" onClick={reset}>
                    {t('filters.clearAll')}
                  </Button>
                }
              />
            )}
          </div>
        )}
      </section>

      {form ? <TradeFormSheet trade={form.trade} onClose={() => setForm(null)} /> : null}

      <JournalFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onChange={patch}
        onReset={reset}
        tagOptions={tagOptions}
        strategyOptions={strategyOptions}
        bounds={bounds}
        variant="overview"
      />

      <SortSheet
        open={sortOpen}
        onClose={() => setSortOpen(false)}
        field={sort.field}
        fieldOptions={sortOptions}
        onFieldChange={changeSortField}
        direction={sort.direction}
        onDirectionChange={(direction) => setSort((current) => ({ ...current, direction }))}
      />

      <Sheet
        open={deleting !== null}
        onClose={closeDelete}
        title={t('journal.deleteTitle')}
        footer={
          <>
            <Button variant="text" onClick={closeDelete} disabled={deleteBusy}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => void confirmDelete()} disabled={deleteBusy}>
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            {t('journal.deleteConfirm', { symbol: deleting?.symbol ?? '' })}
          </p>
          {deleteError ? (
            <p role="alert" className="text-sm text-error">
              {deleteError}
            </p>
          ) : null}
        </div>
      </Sheet>
    </ViewportPage>
  )
}
