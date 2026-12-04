import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger'
type ButtonSize = 'sm' | 'md'

const variantClasses: Record<ButtonVariant, string> = {
  filled: 'bg-primary text-on-primary',
  tonal: 'border border-outline-variant bg-surface-container text-on-surface',
  outlined: 'border border-outline text-on-surface',
  text: 'text-primary',
  danger: 'bg-error-container text-on-error-container',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-control gap-2 px-3 text-sm',
  md: 'h-control gap-2 px-4 text-sm',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
}

export function Button({
  variant = 'filled',
  size = 'md',
  icon,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'state-layer inline-flex shrink-0 items-center justify-center rounded-app-sm font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-[0.38]',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {icon ? <span className="[&>svg]:size-4">{icon}</span> : null}
      {children}
    </button>
  )
}
