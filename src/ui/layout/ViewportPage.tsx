import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const VIEWPORT_CARD_MIN_HEIGHT =
  'min-h-[calc(100dvh-var(--spacing-topbar-safe)-var(--spacing-subtabbar)-var(--spacing-safe-bottom)-2rem)] sm:min-h-[calc(100dvh-var(--spacing-topbar-safe)-var(--spacing-subtabbar)-var(--spacing-safe-bottom)-3rem)]'

export interface ViewportPageProps {
  children: ReactNode
  className?: string
}

export function ViewportPage({ children, className }: ViewportPageProps) {
  return <div className={cn('flex h-full min-h-0 flex-col p-4 sm:p-6', className)}>{children}</div>
}
