const PORTFOLIO_COLORS = [
  'var(--md-sys-color-primary)',
  'var(--md-sys-color-tertiary)',
  'var(--md-sys-color-secondary)',
  'var(--md-sys-color-primary-container)',
  'var(--md-sys-color-tertiary-container)',
  'var(--md-sys-color-secondary-container)',
]

export function portfolioColor(index: number): string {
  return PORTFOLIO_COLORS[index % PORTFOLIO_COLORS.length] ?? 'var(--md-sys-color-primary)'
}
