import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import type { TabDef } from '@/navigation/types'

function revealActiveTab(scroller: HTMLElement, active: HTMLElement) {
  const scrollerRect = scroller.getBoundingClientRect()
  const activeRect = active.getBoundingClientRect()
  if (activeRect.left >= scrollerRect.left && activeRect.right <= scrollerRect.right) return
  const offset =
    activeRect.left + activeRect.width / 2 - (scrollerRect.left + scrollerRect.width / 2)
  scroller.scrollLeft += offset
}

export function SubTabBar({ tab }: { tab: TabDef }) {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const scrollerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const active = scroller.querySelector<HTMLElement>('[data-active="true"]')
    if (!active) return
    revealActiveTab(scroller, active)
  }, [pathname])

  if (tab.subtabs.length < 2) return null

  return (
    <div className="glass-panel glass-chrome glass-chrome-end shrink-0 rounded-none border-x-0 border-t-0">
      <nav
        ref={scrollerRef}
        aria-label={t('shell.sections', { tab: t(tab.labelKey) })}
        className="no-scrollbar scroll-fade-x flex h-subtabbar items-center gap-1 overflow-x-auto overflow-y-hidden overscroll-none px-4 sm:px-6"
      >
        {tab.subtabs.map((subtab) => {
          const active = pathname === subtab.path
          return (
            <NavLink
              key={subtab.id}
              to={subtab.path}
              data-active={active}
              className="group flex h-control shrink-0 items-center"
            >
              <span
                className={cn(
                  'flex h-8 items-center rounded-app-xs border px-3 text-sm font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-transparent text-on-surface-variant group-hover:text-on-surface',
                )}
              >
                {t(subtab.labelKey)}
              </span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
