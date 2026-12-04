import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  size?: 'sm' | 'md'
}

export function IconButton({
  label,
  size = 'md',
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'state-layer inline-flex shrink-0 items-center justify-center rounded-app-sm text-on-surface-variant transition-colors hover:text-on-surface disabled:pointer-events-none disabled:opacity-[0.38] [&>svg]:size-5',
        size === 'sm' ? 'size-control [&>svg]:size-4' : 'size-control',
        className,
      )}
      {...props}
    />
  )
}
