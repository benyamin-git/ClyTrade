import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { buildAllocation, calculatePortfolioTotals } from '@/calculations/portfolioMetrics'
import type { Asset } from '@/data/models/asset'
import { deleteAsset, listAssets } from '@/data/repositories/assets.repo'
import { FilterBar } from '@/features/filters/FilterBar'
import { activeGroupCount } from '@/features/filters/filterUtils'
import { useFilterState } from '@/features/filters/useFilterState'
import { usePreferences } from '@/features/settings/SettingsContext'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { formatCurrency, formatPercent } from '@/lib/format'
import { usePrices } from '@/market/usePrices'
import { priceKeyFor, type MarketRef } from '@/market/types'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { EmptyState } from '@/ui/components/EmptyState'
import { Sheet } from '@/ui/components/Sheet'
import { ViewportPage } from '@/ui/layout/ViewportPage'
import { AssetFormSheet } from '../components/AssetFormSheet'
import { PortfolioAllocationBar } from '../components/PortfolioAllocationBar'
import { PortfolioFilterSheet } from '../components/PortfolioFilterSheet'
import { PortfolioHoldings } from '../components/PortfolioHoldings'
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
  allocationLookup,
  pnlToneClass,
  sortAllocationByValue,
  sortRowsByValue,
} from '../logic/portfolioDisplay'

interface HeroStatProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: string
  className?: string
}

function HeroStat({ label, value, hint, tone, className }: HeroStatProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <span className="text-xs font-medium tracking-wide text-on-surface-variant uppercase">
        {label}
      </span>
      <span className={cn('tabular truncate text-2xl font-semibold', tone)}>{value}</span>
      {hint ? <span className="truncate text-xs text-on-surface-variant">{hint}</span> : null}
    </div>
  )
}

export function PortfolioOverviewPage() {
  const { preferences } = usePreferences()
  const { t } = useI18n()
  const assets = useLiveQuery(() => listAssets(), [], undefined)
  const rows = useMemo<AssetRow[]>(() => toAssetRows(assets ?? []), [assets])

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
  const { prices } = usePrices(refs, 'portfolio')
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const { filters, patch, reset } = useFilterState(DEFAULT_ASSET_FILTERS)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [form, setForm] = useState<{ asset: Asset | null } | null>(null)
  const [deleting, setDeleting] = useState<Asset | null>(null)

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
  const displayRows = useMemo(() => sortRowsByValue(filteredRows), [filteredRows])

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

  return (
    <ViewportPage className="gap-3 overflow-y-auto">
      <FilterBar
        activeCount={activeCount}
        onOpenFilters={() => setSheetOpen(true)}
        trailing={
          <Button size="sm" icon={<Plus />} onClick={() => setForm({ asset: null })}>
            {t('portfolio.addAsset')}
          </Button>
        }
      />

      <Card className="shrink-0" data-testid="portfolio-hero">
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-outline-variant/50 p-4 sm:grid-cols-3">
          <HeroStat
            className="col-span-2 sm:col-span-1"
            label={t('portfolio.stats.totalValue')}
            value={formatCurrency(totals.value, preferences.currency)}
            hint={t('portfolio.stats.assetCount', { count: totals.assets })}
          />
          <HeroStat
            label={t('portfolio.stats.unrealizedPnl')}
            value={formatCurrency(totals.pnl, preferences.currency)}
            tone={pnlToneClass(totals.pnl)}
            hint={
              totals.pnlPercent === null ? (
                '—'
              ) : (
                <span className={pnlToneClass(totals.pnlPercent)}>
                  {formatPercent(totals.pnlPercent)}
                </span>
              )
            }
          />
          <HeroStat
            label={t('portfolio.stats.totalCost')}
            value={formatCurrency(totals.cost, preferences.currency)}
          />
        </div>
        {barSegments.length > 0 ? (
          <div className="p-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold tracking-wide text-on-surface-variant uppercase">
                {t('portfolio.stats.allocation')}
              </span>
              <span className="text-xs text-on-surface-variant">{t('portfolio.largestFirst')}</span>
            </div>
            <PortfolioAllocationBar segments={barSegments} label={barLabel} />
          </div>
        ) : null}
      </Card>

      <Card
        title={t('portfolio.holdings')}
        className={cn(
          'shrink-0',
          displayRows.length > 0 &&
            'min-h-[calc(100dvh-var(--spacing-topbar-safe)-var(--spacing-subtabbar)-2rem)] sm:min-h-[calc(100dvh-var(--spacing-topbar-safe)-var(--spacing-subtabbar)-3rem)]',
        )}
        data-testid="portfolio-holdings"
      >
        <PortfolioHoldings
          rows={displayRows}
          allocationById={allocationById}
          prices={prices}
          now={now}
          currency={preferences.currency}
          onEdit={(asset) => setForm({ asset })}
          onDelete={(asset) => setDeleting(asset)}
          empty={
            rows.length === 0 ? (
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
            )
          }
        />
      </Card>

      {form ? <AssetFormSheet asset={form.asset} onClose={() => setForm(null)} /> : null}

      <PortfolioFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onChange={patch}
        onReset={reset}
        bounds={bounds}
      />

      <Sheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('portfolio.deleteTitle')}
        footer={
          <>
            <Button variant="text" onClick={() => setDeleting(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleting) void deleteAsset(deleting.id)
                setDeleting(null)
              }}
            >
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p className="text-sm">
          {t('portfolio.deleteConfirm', { symbol: deleting?.symbol ?? '' })}
        </p>
      </Sheet>
    </ViewportPage>
  )
}
