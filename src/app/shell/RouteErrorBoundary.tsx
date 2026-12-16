import { Component, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { DEFAULT_CALCULATOR_PATH } from '@/features/calculations/registry'
import { useI18n } from '@/i18n/I18nContext'
import { Button } from '@/ui/components/Button'

interface RouteErrorBoundaryProps {
  resetKey?: string
  children: ReactNode
}

interface RouteErrorBoundaryState {
  error: Error | null
}

function RouteErrorFallback() {
  const { t } = useI18n()
  const navigate = useNavigate()

  return (
    <div
      role="alert"
      className="mx-auto flex h-full w-full max-w-xl flex-col items-start justify-center gap-3 p-6"
    >
      <h2 className="type-title text-on-surface">{t('shell.routeErrorTitle')}</h2>
      <p className="text-sm text-on-surface-variant">{t('shell.routeErrorBody')}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => window.location.reload()}>{t('shell.reload')}</Button>
        <Button variant="outlined" onClick={() => navigate(DEFAULT_CALCULATOR_PATH)}>
          {t('shell.goToCalculations')}
        </Button>
      </div>
    </div>
  )
}

export class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return { error }
  }

  componentDidUpdate(previous: RouteErrorBoundaryProps): void {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null })
    }
  }

  render(): ReactNode {
    if (this.state.error) return <RouteErrorFallback />
    return this.props.children
  }
}
