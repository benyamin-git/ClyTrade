import { ResponsiveContainer, Treemap, type TreemapNode } from 'recharts'
import { formatCurrency } from '@/lib/format'

export interface PortfolioMapItem {
  id: string
  symbol: string
  value: number
  pnl: number
  sharePercent: number
  [key: string]: unknown
}

export interface PortfolioTreemapProps {
  items: readonly PortfolioMapItem[]
  currency: string
  label: string
}

type PortfolioMapNode = TreemapNode & PortfolioMapItem

function mapCellColor(pnl: number): string {
  if (pnl > 0) return 'var(--app-color-profit)'
  if (pnl < 0) return 'var(--app-color-loss)'
  return 'var(--md-sys-color-surface-container-high)'
}

function PortfolioMapCell(props: PortfolioMapNode & { currency: string }) {
  const { x, y, width, height, symbol, value, pnl, currency } = props
  if (props.depth === 0 || (props.children && props.children.length > 0)) return <g />

  const showLabel = width >= 64 && height >= 40
  const labelColor =
    pnl > 0
      ? 'var(--app-color-on-profit)'
      : pnl < 0
        ? 'var(--app-color-on-loss)'
        : 'var(--md-sys-color-on-surface)'

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={3}
        fill={mapCellColor(pnl)}
        stroke="var(--md-sys-color-outline-variant)"
        strokeWidth={1}
      />
      {showLabel ? (
        <>
          <text x={x + 8} y={y + 18} fill={labelColor} fontSize={11} fontWeight={600}>
            {symbol}
          </text>
          <text
            x={x + 8}
            y={y + 32}
            fill={pnl === 0 ? 'var(--md-sys-color-on-surface-variant)' : labelColor}
            fontSize={10}
          >
            {formatCurrency(value, currency)}
          </text>
        </>
      ) : null}
    </g>
  )
}

export function PortfolioTreemap({ items, currency, label }: PortfolioTreemapProps) {
  const visible = items.filter((item) => item.value > 0)
  if (visible.length === 0) return null

  return (
    <div dir="ltr" role="img" aria-label={label} className="h-72 w-full p-3 sm:h-80">
      <ResponsiveContainer width="100%" height="100%">
        <Treemap
          data={visible}
          dataKey="value"
          nameKey="symbol"
          aspectRatio={4 / 3}
          nodeGap={2}
          isAnimationActive={false}
          content={(props) => (
            <PortfolioMapCell {...(props as PortfolioMapNode)} currency={currency} />
          )}
        />
      </ResponsiveContainer>
    </div>
  )
}
