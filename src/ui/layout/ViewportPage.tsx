import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const VIEWPORT_CARD_MIN_HEIGHT =
  'min-h-[calc(100dvh-var(--spacing-topbar-safe)-var(--spacing-subtabbar)-var(--spacing-safe-bottom)-2rem)] sm:min-h-[calc(100dvh-var(--spacing-topbar-safe)-var(--spacing-subtabbar)-var(--spacing-safe-bottom)-3rem)]'

export interface ViewportPageProps {
  children: ReactNode
  className?: string
  tabIndex?: number
}

export function ViewportPage({ children, className, tabIndex }: ViewportPageProps) {
  return (
    <div
      data-viewport-scroll=""
      tabIndex={tabIndex}
      className={cn(
        'flex h-full min-h-0 flex-col overflow-x-hidden overscroll-none px-gutter pb-gutter pt-[calc(var(--app-viewport-chrome-h,var(--spacing-topbar-safe))+var(--spacing-gutter))]',
        className,
      )}
    >
      {children}
    </div>
  )
}
