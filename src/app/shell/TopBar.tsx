import { Menu } from 'lucide-react'
import { useLocation } from 'react-router'
import { useUnreadAlertCount } from '@/features/alerts/logic/useUnreadAlertCount'
import { useI18n } from '@/i18n/I18nContext'
import { findTab } from '@/navigation/tabs'
import { IconButton } from '@/ui/components/IconButton'

export interface TopBarProps {
  title: string
  subtitle?: string
  onOpenNav: () => void
}

export function TopBar({ title, subtitle, onOpenNav }: TopBarProps) {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const unreadCount = useUnreadAlertCount()
  const showUnread = unreadCount > 0 && findTab(pathname)?.id !== 'alerts'

  return (
    <header className="glass-panel flex h-topbar-safe shrink-0 items-center gap-3 rounded-none border-x-0 border-t-0 border-b border-outline-soft px-4 pt-safe-top sm:px-6">
      <IconButton label={t('shell.openNavigation')} onClick={onOpenNav}>
        <Menu />
      </IconButton>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-base font-semibold sm:text-lg">{title}</h1>
          {showUnread ? (
            <span
              data-testid="alerts-unread-dot"
              aria-label={t('alerts.unread', { count: unreadCount })}
              className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-app-xs bg-primary px-1 text-2xs font-medium tabular-nums text-on-primary"
            >
              {unreadCount}
            </span>
          ) : null}
        </div>
        {subtitle ? <p className="truncate text-2xs text-on-surface-variant">{subtitle}</p> : null}
      </div>
    </header>
  )
}
