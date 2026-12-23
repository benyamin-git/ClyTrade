import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export type ChipTone = 'neutral' | 'primary' | 'profit' | 'loss' | 'warning'

const toneClasses: Record<ChipTone, string> = {
  neutral: 'border-outline-variant glass-tint text-on-surface-variant',
  primary: 'border-primary-line bg-primary-surface text-primary',
  profit: 'border-profit/40 bg-profit/10 text-profit',
  loss: 'border-loss/40 bg-loss/10 text-loss',
  warning: 'border-warning/40 bg-warning/10 text-warning',
}

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: ChipTone
  dot?: boolean
  wrap?: boolean
}

export function Chip({
  tone = 'neutral',
  dot = false,
  wrap = false,
  className,
  children,
  ...props
}: ChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-app-xs border px-2 text-2xs font-medium',
        wrap
          ? 'h-auto min-h-6 max-w-full min-w-0 shrink py-0.5 text-start whitespace-normal break-words'
          : 'h-6 shrink-0 whitespace-nowrap',
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden="true" className="size-1.5 rounded-app-full bg-current" /> : null}
      {children}
    </span>
  )
}
