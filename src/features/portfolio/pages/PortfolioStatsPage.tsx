import { useEffect, useMemo, useState } from 'react'
import { buildAllocation, calculatePortfolioTotals } from '@/calculations/portfolioMetrics'
import { listAssets } from '@/data/repositories/assets.repo'
import { useLiveData } from '@/data/useLiveData'
import { FilterBar } from '@/features/filters/FilterBar'
import { activeGroupCount } from '@/features/filters/filterUtils'
import { useFilterState } from '@/features/filters/useFilterState'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { formatCurrency, formatNumber, formatPercent } from '@/lib/format'
import { priceKeyFor, type MarketRef } from '@/market/types'
import { usePrices } from '@/market/usePrices'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { EmptyState } from '@/ui/components/EmptyState'
import { QueryState } from '@/ui/components/QueryState'
import { Stat } from '@/ui/components/Stat'
import { ViewportPage } from '@/ui/layout/ViewportPage'
import { PortfolioAllocationBar } from '../components/PortfolioAllocationBar'
import { PortfolioFilterSheet } from '../components/PortfolioFilterSheet'
import { PortfolioPriceStatus } from '../components/PortfolioPriceStatus'
import { PortfolioTreemap } from '../components/PortfolioTreemap'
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
  allocationBarLabel,
  pnlTone,
  pnlToneClass,
  sortAllocationByValue,
  sortPnlByImpact,
} from '../logic/portfolioDisplay'

const overviewLinkClass =
  'state-layer inline-flex h-control shrink-0 items-center justify-center rounded-app-sm border border-outline px-3 text-sm font-semibold whitespace-nowrap text-on-surface transition-colors'

export function PortfolioStatsPage() {
  const { preferences } = usePreferences()
  const { t } = useI18n()
  const query = useLiveData(() => listAssets())
  const assets = query.status === 'ready' ? query.data : null
  const currency = preferences.currency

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
  const { filters, patch, reset } = useFilterState(DEFAULT_ASSET_FILTERS)
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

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
  const rowById = useMemo(
    () => new Map(filteredRows.map((row) => [row.asset.id, row])),
    [filteredRows],
  )
  const allocationEntries = useMemo(
    () =>
      sortedAllocation.map((entry) => ({
        ...entry,
        pnl: rowById.get(entry.id)?.metrics?.pnl ?? 0,
      })),
    [sortedAllocation, rowById],
  )
  const pnlData = useMemo(() => sortPnlByImpact(filteredRows), [filteredRows])

  const barSegments = useMemo(
    () =>
      allocationEntries.map((entry) => ({
        id: entry.id,
        label: entry.symbol,
        value: entry.value,
        sharePercent: entry.sharePercent,
        color: portfolioColor(entry.colorIndex),
      })),
    [allocationEntries],
  )
  const barLabel = allocationBarLabel(t('portfolio.stats.allocation'), allocationEntries)
  const mapLabel = `${t('portfolio.stats.portfolioMap')}: ${t('portfolio.stats.mapHint')}`
  const hasUnpriced = filteredRows.some((row) => row.effectivePrice.price === null)
  const hasUnpricedManualCrypto = filteredRows.some(
    (row) =>
      row.effectivePrice.price === null && row.asset.market === 'crypto' && !row.asset.autoPrice,
  )
  const shareById = useMemo(
    () => new Map(allocationEntries.map((entry) => [entry.id, entry.sharePercent])),
    [allocationEntries],
  )

  if (query.status !== 'ready') {
    return (
      <ViewportPage className="gap-4 overflow-y-auto">
        <QueryState status={query.status} onRetry={query.retry} />
      </ViewportPage>
    )
  }

  const overviewLink = (
    <a href="#/portfolio/overview" className={overviewLinkClass}>
      {t('portfolio.stats.overviewCta')}
    </a>
  )

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <FilterBar
        activeCount={activeCount}
        onOpenFilters={() => setSheetOpen(true)}
        trailing={
          <span className="text-xs text-on-surface-variant">
            {t('portfolio.stats.assetCount', { count: totals.assets })}
          </span>
        }
      />
      <PortfolioPriceStatus
        status={status}
        refreshing={refreshing}
        now={now}
        onRefresh={() => void handleRefresh()}
        hasTrackedRefs={refs.length > 0}
      />
      {rows.length === 0 ? (
        <Card variant="glass-sub" className="flex-1">
          <EmptyState
            title={t('portfolio.stats.nothingToAnalyzeTitle')}
            description={t('portfolio.stats.nothingToAnalyzeDescription')}
            action={overviewLink}
          />
        </Card>
      ) : filteredRows.length === 0 ? (
        <Card variant="glass-sub" className="flex-1">
          <EmptyState
            title={t('filters.assetNoMatchTitle')}
            description={t('filters.assetNoMatchDescription')}
            action={
              <Button size="sm" variant="outlined" onClick={reset}>
                {t('filters.clearAll')}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <section className="glass-panel shrink-0 p-4" data-testid="portfolio-summary">
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
              <Stat
                label={t('portfolio.stats.totalValue')}
                value={formatCurrency(totals.value, currency)}
                size="lg"
                tone="primary"
                className="col-span-2 sm:col-span-1"
              />
              <Stat
                label={t('portfolio.stats.totalCost')}
                value={formatCurrency(totals.cost, currency)}
              />
              <Stat
                label={t('portfolio.stats.unrealizedPnl')}
                value={formatCurrency(totals.pnl, currency)}
                tone={pnlTone(totals.pnl)}
              />
              <Stat
                label={t('portfolio.stats.return')}
                value={totals.pnlPercent === null ? '—' : formatPercent(totals.pnlPercent)}
                tone={pnlTone(totals.pnlPercent)}
                hint={t('portfolio.stats.assetCount', { count: totals.assets })}
              />
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-12">
            <Card
              variant="glass-sub"
              title={t('portfolio.stats.portfolioMap')}
              className="lg:col-span-7"
              data-testid="portfolio-map"
            >
              <PortfolioTreemap items={allocationEntries} currency={currency} label={mapLabel} />
              <p className="px-4 pb-3 text-2xs text-on-surface-variant">
                {t('portfolio.stats.mapHint')}
              </p>
              <table className="sr-only">
                <caption>{t('portfolio.stats.pnlByAsset')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('portfolio.columns.asset')}</th>
                    <th scope="col">{t('portfolio.columns.value')}</th>
                    <th scope="col">{t('portfolio.stats.share')}</th>
                    <th scope="col">{t('portfolio.stats.pnl')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pnlData.map((entry) => {
                    const row = rowById.get(entry.id)
                    const rowValue = row?.metrics?.value ?? null
                    const share = shareById.get(entry.id) ?? null
                    return (
                      <tr key={entry.id}>
                        <td>{entry.symbol}</td>
                        <td>{rowValue === null ? '—' : formatCurrency(rowValue, currency)}</td>
                        <td>{share === null ? '—' : formatPercent(share, 1)}</td>
                        <td>{formatCurrency(entry.pnl, currency)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Card>

            <Card
              variant="glass-sub"
              title={t('portfolio.stats.allocation')}
              actions={
                <span className="text-xs text-on-surface-variant">
                  {t('portfolio.largestFirst')}
                </span>
              }
              className="lg:col-span-5"
              data-testid="portfolio-allocation"
            >
              <div className="flex flex-col gap-3 p-4">
                <PortfolioAllocationBar segments={barSegments} label={barLabel} />
                <ul className="flex flex-col">
                  {allocationEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center gap-2 border-b border-outline-variant/30 py-2 text-sm last:border-0"
                    >
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full ring-1 ring-outline/60"
                        style={{ backgroundColor: portfolioColor(entry.colorIndex) }}
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">{entry.symbol}</span>
                      <span className="w-12 text-end tabular text-on-surface-variant">
                        {formatPercent(entry.sharePercent, 1)}
                      </span>
                      <span className="w-20 text-end tabular">
                        {formatCurrency(entry.value, currency)}
                      </span>
                      <span className={cn('w-20 text-end tabular', pnlToneClass(entry.pnl))}>
                        {formatCurrency(entry.pnl, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div
                  data-testid="portfolio-allocation-total"
                  className="flex items-center gap-2 border-t border-outline-variant/60 pt-2 text-sm font-semibold"
                >
                  <span aria-hidden="true" className="size-2.5 shrink-0" />
                  <span className="min-w-0 flex-1">{t('portfolio.stats.total')}</span>
                  <span className="w-12 text-end tabular">{formatPercent(100, 1)}</span>
                  <span className="w-20 text-end tabular">
                    {formatCurrency(totals.value, currency)}
                  </span>
                  <span className={cn('w-20 text-end tabular', pnlToneClass(totals.pnl))}>
                    {formatCurrency(totals.pnl, currency)}
                  </span>
                </div>
              </div>
              <table className="sr-only">
                <caption>{t('portfolio.stats.allocation')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('portfolio.columns.asset')}</th>
                    <th scope="col">{t('portfolio.stats.share')}</th>
                    <th scope="col">{t('portfolio.columns.value')}</th>
                    <th scope="col">{t('portfolio.stats.pnl')}</th>
                  </tr>
                </thead>
                <tbody>
                  {allocationEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.symbol}</td>
                      <td>{formatPercent(entry.sharePercent, 1)}</td>
                      <td>{formatCurrency(entry.value, currency)}</td>
                      <td>{formatCurrency(entry.pnl, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>

          {hasUnpriced ? (
            <p className="text-2xs text-on-surface-variant">
              {t('portfolio.stats.valuationNote', {
                zero: formatNumber(0, { maximumFractionDigits: 2 }),
              })}
            </p>
          ) : null}
          {hasUnpriced && hasUnpricedManualCrypto ? (
            <p className="text-2xs text-on-surface-variant">
              {t('portfolio.stats.valuationNoteLive')}
            </p>
          ) : null}
        </>
      )}

      <PortfolioFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onChange={patch}
        onReset={reset}
        bounds={bounds}
      />
    </ViewportPage>
  )
}
