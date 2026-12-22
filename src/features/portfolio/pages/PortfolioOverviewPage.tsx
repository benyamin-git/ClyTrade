import { useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { buildAllocation, calculatePortfolioTotals } from '@/calculations/portfolioMetrics'
import type { Asset } from '@/data/models/asset'
import { deleteAsset, listAssets } from '@/data/repositories/assets.repo'
import { useLiveData } from '@/data/useLiveData'
import { FilterBar } from '@/features/filters/FilterBar'
import { activeGroupCount } from '@/features/filters/filterUtils'
import { useFilterState } from '@/features/filters/useFilterState'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import type { TranslationKey } from '@/i18n/types'
import { cn } from '@/lib/cn'
import { formatCurrency, formatPercent } from '@/lib/format'
import { usePrices } from '@/market/usePrices'
import { priceKeyFor, type MarketRef } from '@/market/types'
import { Button } from '@/ui/components/Button'
import { EmptyState } from '@/ui/components/EmptyState'
import { QueryState } from '@/ui/components/QueryState'
import { Sheet } from '@/ui/components/Sheet'
import { SortButton, SortSheet } from '@/ui/components/SortSheet'
import { VIEWPORT_CARD_MIN_HEIGHT, ViewportPage } from '@/ui/layout/ViewportPage'
import { AssetFormSheet } from '../components/AssetFormSheet'
import { PortfolioAllocationBar } from '../components/PortfolioAllocationBar'
import { PortfolioFilterSheet } from '../components/PortfolioFilterSheet'
import { PortfolioHoldings } from '../components/PortfolioHoldings'
import { PortfolioPriceStatus } from '../components/PortfolioPriceStatus'
import { portfolioColor } from '../components/portfolioColors'
import {
  ASSET_FILTER_GROUPS,
  DEFAULT_ASSET_FILTERS,
  assetNumericBounds,
  filterAssets,
  toAssetRows,
  toPortfolioInputs,
  type AssetRow,
} from '../logic/assetFilters'
import {
  ASSET_SORT_FIELDS,
  DEFAULT_ASSET_SORT,
  allocationBarLabel,
  allocationLookup,
  assetSortDirection,
  pnlToneClass,
  sortAllocationByValue,
  sortAssetRows,
  type AssetSort,
  type AssetSortField,
} from '../logic/portfolioDisplay'

const ASSET_SORT_LABEL_KEYS: Record<AssetSortField, TranslationKey> = {
  value: 'portfolio.columns.value',
  pnl: 'portfolio.stats.unrealizedPnl',
  pnlPercent: 'portfolio.columns.pnlPercent',
  quantity: 'fields.quantity',
  averageCost: 'portfolio.columns.avgCost',
  currentPrice: 'portfolio.columns.price',
  symbol: 'fields.symbol',
}

export function PortfolioOverviewPage() {
  const { preferences } = usePreferences()
  const { t } = useI18n()
  const query = useLiveData(() => listAssets())
  const assets = query.status === 'ready' ? query.data : null
  const refs = useMemo<MarketRef[]>(
    () =>
      (assets ?? [])
        .filter((asset) => asset.market === 'crypto' && asset.autoPrice)
        .map((asset) => ({
          key: priceKeyFor(asset),
          symbol: asset.symbol,
          binanceSymbol: asset.binanceSymbol,
          coingeckoId: asset.coingeckoId,
        })),
    [assets],
  )
  const { prices, status, refresh } = usePrices(refs, 'portfolio')
  const [now, setNow] = useState(() => Date.now())
  const [refreshing, setRefreshing] = useState(false)
  const rows = useMemo<AssetRow[]>(
    () => toAssetRows(assets ?? [], prices, now),
    [assets, prices, now],
  )

  async function handleRefresh() {
    setRefreshing(true)
    try {
      await refresh()
    } catch {
      // status surfaces the failure
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const { filters, patch, reset } = useFilterState(DEFAULT_ASSET_FILTERS)
  const [sort, setSort] = useState<AssetSort>(DEFAULT_ASSET_SORT)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)
  const [form, setForm] = useState<{ asset: Asset | null } | null>(null)
  const [deleting, setDeleting] = useState<Asset | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  function openDelete(asset: Asset) {
    setDeleteError(null)
    setDeleting(asset)
  }

  function closeDelete() {
    if (deleteBusy) return
    setDeleting(null)
    setDeleteError(null)
  }

  async function confirmDelete() {
    const asset = deleting
    if (!asset || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await deleteAsset(asset.id)
      setDeleting(null)
    } catch {
      setDeleteError(t('portfolio.deleteFailed'))
    } finally {
      setDeleteBusy(false)
    }
  }

  const filteredRows = useMemo(() => filterAssets(rows, filters), [rows, filters])
  const activeCount = activeGroupCount(filters, ASSET_FILTER_GROUPS)
  const bounds = useMemo(() => assetNumericBounds(rows), [rows])

  const inputs = useMemo(() => toPortfolioInputs(filteredRows), [filteredRows])
  const totals = useMemo(() => calculatePortfolioTotals(inputs), [inputs])
  const allocation = useMemo(() => buildAllocation(inputs), [inputs])
  const sortedAllocation = useMemo(
    () => sortAllocationByValue(inputs, allocation),
    [inputs, allocation],
  )
  const allocationById = useMemo(() => allocationLookup(sortedAllocation), [sortedAllocation])
  const displayRows = useMemo(() => sortAssetRows(filteredRows, sort), [filteredRows, sort])
  const sortOptions = ASSET_SORT_FIELDS.map((field) => ({
    value: field,
    label: t(ASSET_SORT_LABEL_KEYS[field]),
  }))

  function changeSortField(field: AssetSortField) {
    setSort((current) =>
      current.field === field ? current : { field, direction: assetSortDirection(field) },
    )
  }

  const barSegments = useMemo(
    () =>
      sortedAllocation.map((entry) => ({
        id: entry.id,
        label: entry.symbol,
        value: entry.value,
        sharePercent: entry.sharePercent,
        color: portfolioColor(entry.colorIndex),
      })),
    [sortedAllocation],
  )
  const barLabel = allocationBarLabel(t('portfolio.stats.allocation'), sortedAllocation)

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
          <Button size="sm" icon={<Plus />} onClick={() => setForm({ asset: null })}>
            {t('portfolio.addAsset')}
          </Button>
        }
      />
      <PortfolioPriceStatus
        status={status}
        refreshing={refreshing}
        now={now}
        onRefresh={() => void handleRefresh()}
        hasTrackedRefs={refs.length > 0}
      />

      <section data-testid="portfolio-hero" className="glass-panel shrink-0 p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] sm:gap-x-6">
          <div className="col-span-2 border-b border-outline-soft pb-2 sm:col-span-1 sm:border-b-0 sm:pe-6">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="type-label text-on-surface-variant">
                {t('portfolio.stats.totalValue')}
              </span>
              <span className="text-2xs text-on-surface-variant">
                {t('portfolio.stats.assetCount', { count: totals.assets })}
              </span>
            </div>
            <p className="tabular mt-1 truncate text-2xl font-bold tracking-[-0.02em] text-primary">
              {formatCurrency(totals.value, preferences.currency)}
            </p>
          </div>

          <div className="sm:border-s sm:border-outline-soft sm:ps-6">
            <span className="type-label text-on-surface-variant">
              {t('portfolio.stats.unrealizedPnl')}
            </span>
            <p
              className={cn(
                'tabular mt-1 truncate text-lg font-semibold tracking-[-0.01em]',
                pnlToneClass(totals.pnl),
              )}
            >
              {formatCurrency(totals.pnl, preferences.currency)}
            </p>
            <p className={cn('tabular truncate text-2xs', pnlToneClass(totals.pnlPercent))}>
              {totals.pnlPercent === null ? '—' : formatPercent(totals.pnlPercent)}
            </p>
          </div>

          <div className="border-s border-outline-soft ps-4 sm:ps-6">
            <span className="type-label text-on-surface-variant">
              {t('portfolio.stats.totalCost')}
            </span>
            <p className="tabular mt-1 truncate text-lg font-semibold tracking-[-0.01em]">
              {formatCurrency(totals.cost, preferences.currency)}
            </p>
          </div>
        </div>

        {barSegments.length > 0 ? (
          <div className="mt-3 border-t border-outline-soft pt-3 sm:mt-4 sm:pt-4">
            <div className="flex items-center justify-between gap-3">
              <span className="type-label text-on-surface-variant">
                {t('portfolio.stats.allocation')}
              </span>
              <span className="text-2xs text-on-surface-variant">
                {t('portfolio.largestFirst')}
              </span>
            </div>
            <PortfolioAllocationBar segments={barSegments} label={barLabel} className="mt-1.5" />
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">
              {sortedAllocation.map((entry) => (
                <span
                  key={entry.id}
                  className="inline-flex items-center gap-2 text-2xs text-on-surface-variant"
                >
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-app-full ring-1 ring-outline-variant"
                    style={{ backgroundColor: portfolioColor(entry.colorIndex) }}
                  />
                  <span>{entry.symbol}</span>
                  <span className="font-semibold text-on-surface">
                    {formatPercent(entry.sharePercent, 1)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section
        aria-label={t('portfolio.holdings')}
        data-testid="portfolio-holdings"
        className={cn(
          'flex flex-col gap-2',
          displayRows.length > 0 && 'shrink-0',
          displayRows.length > 0 && VIEWPORT_CARD_MIN_HEIGHT,
        )}
      >
        <header className="flex min-h-12 items-center gap-3 px-1">
          <h2 className="type-label min-w-0 truncate text-on-surface-variant">
            {t('portfolio.holdings')}
          </h2>
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-app-xs border border-outline-variant glass-tint px-2 text-2xs font-medium tabular-nums text-on-surface-variant">
            {displayRows.length}
          </span>
          <SortButton
            className="ms-auto"
            fieldLabel={t(ASSET_SORT_LABEL_KEYS[sort.field])}
            direction={sort.direction}
            onClick={() => setSortOpen(true)}
          />
        </header>
        {displayRows.length > 0 ? (
          <PortfolioHoldings
            rows={displayRows}
            allocationById={allocationById}
            prices={prices}
            now={now}
            currency={preferences.currency}
            onEdit={(asset) => setForm({ asset })}
            onDelete={openDelete}
          />
        ) : (
          <div className="glass-sub">
            {rows.length === 0 ? (
              <EmptyState
                title={t('portfolio.emptyTitle')}
                description={t('portfolio.emptyDescription')}
                action={
                  <Button size="sm" icon={<Plus />} onClick={() => setForm({ asset: null })}>
                    {t('portfolio.addAsset')}
                  </Button>
                }
              />
            ) : (
              <EmptyState
                title={t('filters.assetNoMatchTitle')}
                description={t('filters.assetNoMatchDescription')}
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

      {form ? <AssetFormSheet asset={form.asset} onClose={() => setForm(null)} /> : null}

      <PortfolioFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onChange={patch}
        onReset={reset}
        bounds={bounds}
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
        title={t('portfolio.deleteTitle')}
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
            {t('portfolio.deleteConfirm', { symbol: deleting?.symbol ?? '' })}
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
