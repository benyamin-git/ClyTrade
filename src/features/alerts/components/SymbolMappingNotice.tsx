import { RefreshCw } from 'lucide-react'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { retrySymbolMapping, useSymbolMappingStatus } from '@/market/useSymbolMappingSync'
import { Button } from '@/ui/components/Button'

export function SymbolMappingNotice({ className }: { className?: string }) {
  const { t } = useI18n()
  const { failures } = useSymbolMappingStatus()
  if (failures.length === 0) return null
  const symbols = [...new Set(failures.map((failure) => failure.symbol))].join(', ')

  return (
    <div
      role="status"
      data-testid="symbol-mapping-notice"
      className={cn(
        'glass-sub flex flex-wrap items-center gap-2 border-outline-variant/60 px-3 py-2 text-xs text-on-surface-variant',
        className,
      )}
    >
      <p className="min-w-0 flex-1">{t('alerts.mappingFailure.body', { symbols })}</p>
      <Button
        size="sm"
        variant="outlined"
        icon={<RefreshCw />}
        onClick={() => retrySymbolMapping(true)}
      >
        {t('alerts.mappingFailure.retry')}
      </Button>
    </div>
  )
}
