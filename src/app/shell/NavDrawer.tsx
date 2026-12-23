import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation } from 'react-router'
import { X } from 'lucide-react'
import { useUnreadAlertCount } from '@/features/alerts/logic/useUnreadAlertCount'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { tabs } from '@/navigation/tabs'
import { IconButton } from '@/ui/components/IconButton'
import { useFocusTrap } from '@/ui/components/useFocusTrap'
import { useSheetBack } from '@/ui/components/useSheetBack'

export interface NavDrawerProps {
  open: boolean
  onClose: () => void
}

export function NavDrawer({ open, onClose }: NavDrawerProps) {
  const { t } = useI18n()
  const unreadCount = useUnreadAlertCount()
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)

  const isTop = useFocusTrap(open, navRef, onClose)
  useSheetBack(open, onClose)

  return createPortal(
    <div
      role={open ? 'dialog' : undefined}
      aria-modal={open ? true : undefined}
      aria-label={t('shell.mainNavigation')}
      data-testid="nav-drawer-root"
      className={cn('fixed inset-0 z-50', !open && 'pointer-events-none')}
      aria-hidden={!open || !isTop ? true : undefined}
      inert={!open || !isTop}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'absolute inset-0 bg-scrim/50 transition-opacity duration-200',
          open ? 'opacity-100' : 'opacity-0',
        )}
      />
      <nav
        ref={navRef}
        tabIndex={-1}
        aria-label={t('shell.mainNavigation')}
        className={cn(
          'glass-panel absolute inset-y-0 start-0 flex w-72 flex-col rounded-none pb-safe-bottom transition-transform duration-200',
          open ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full',
        )}
      >
        <div className="flex h-topbar-safe shrink-0 items-center justify-between border-b border-outline-soft px-4 pt-safe-top">
          <span className="text-base font-semibold">ClyTrade</span>
          <IconButton label={t('shell.closeNavigation')} onClick={onClose}>
            <X />
          </IconButton>
        </div>
        <ul className="flex flex-col gap-1 p-3">
          {tabs.map((tab) => {
            const unread = tab.id === 'alerts' ? unreadCount : 0
            const alertsActive = pathname === tab.path || pathname.startsWith(`${tab.path}/`)
            return (
              <li key={tab.id}>
                <NavLink
                  to={tab.path}
                  onClick={onClose}
                  aria-label={
                    unread > 0
                      ? `${t(tab.labelKey)}, ${t('alerts.unread', { count: unread })}`
                      : undefined
                  }
                  className={({ isActive }) =>
                    cn(
                      'state-layer flex h-control-touch items-center gap-3 rounded-app-xs px-3 text-sm font-medium',
                      isActive
                        ? 'border border-primary bg-primary text-on-primary'
                        : 'border border-transparent text-on-surface',
                    )
                  }
                >
                  <tab.icon className="size-5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{t(tab.labelKey)}</span>
                  {unread > 0 ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'inline-flex min-w-5 shrink-0 items-center justify-center rounded-app-xs px-2 text-2xs font-medium tabular-nums',
                        alertsActive ? 'bg-on-primary text-primary' : 'bg-primary text-on-primary',
                      )}
                    >
                      {unread}
                    </span>
                  ) : null}
                </NavLink>
              </li>
            )
          })}
        </ul>
        <p className="mt-auto p-4 text-xs text-on-surface">{t('shell.tagline')}</p>
      </nav>
    </div>,
    document.body,
  )
}
