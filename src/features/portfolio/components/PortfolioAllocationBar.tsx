import { cn } from '@/lib/cn'

export interface PortfolioAllocationSegment {
  id: string
  label: string
  value: number
  sharePercent: number
  color: string
}

export interface PortfolioAllocationBarProps {
  segments: readonly PortfolioAllocationSegment[]
  label: string
  className?: string
}

export function PortfolioAllocationBar({
  segments,
  label,
  className,
}: PortfolioAllocationBarProps) {
  const visible = segments.filter((segment) => segment.sharePercent > 0)
  if (visible.length === 0) return null

  return (
    <div
      role="img"
      aria-label={label}
      dir="ltr"
      className={cn(
        'flex h-3 w-full overflow-hidden rounded-app-full bg-surface-container-high ring-1 ring-outline-variant/40',
        className,
      )}
    >
      {visible.map((segment) => (
        <span
          key={segment.id}
          aria-hidden="true"
          className="h-full"
          style={{
            backgroundColor: segment.color,
            flexBasis: 0,
            flexGrow: Math.max(segment.sharePercent, 0.01),
          }}
        />
      ))}
    </div>
  )
}
