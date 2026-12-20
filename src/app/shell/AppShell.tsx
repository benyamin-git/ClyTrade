import { Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useI18n } from '@/i18n/I18nContext'
import { findSubTab, findTab } from '@/navigation/tabs'
import { AppBackdrop } from './AppBackdrop'
import { NavDrawer } from './NavDrawer'
import { RouteAnnouncer } from './RouteAnnouncer'
import { RouteErrorBoundary } from './RouteErrorBoundary'
import { SubTabBar } from './SubTabBar'
import { TopBar } from './TopBar'

export function AppShell() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const [navOpen, setNavOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const mainRef = useRef<HTMLElement>(null)
  const previousPathname = useRef<string | null>(null)
  const tab = findTab(pathname)
  const subtab = tab ? findSubTab(tab, pathname) : undefined
  const hasSubTabs = (tab?.subtabs.length ?? 0) >= 2
  const tabLabel = tab ? t(tab.labelKey) : null
  const subtabLabel = subtab ? t(subtab.labelKey) : null
  const pageLabel = [tabLabel, subtabLabel].filter(Boolean).join(' · ')
  const documentTitle = pageLabel === '' ? 'ClyTrade' : `${pageLabel} · ClyTrade`

  useEffect(() => {
    document.title = documentTitle
  }, [documentTitle])

  useEffect(() => {
    if (previousPathname.current === null) {
      previousPathname.current = pathname
      return
    }
    if (previousPathname.current === pathname) return
    previousPathname.current = pathname
    mainRef.current?.focus({ preventScroll: true })
    setAnnouncement(pageLabel)
  }, [pathname, pageLabel])

  const chromeStyle = {
    '--app-viewport-chrome-h': hasSubTabs
      ? 'calc(var(--app-topbar-safe-h) + var(--app-subtabbar-h))'
      : 'var(--app-topbar-safe-h)',
  } as CSSProperties

  return (
    <div className="relative isolate flex h-dvh flex-col overflow-hidden bg-background text-on-surface">
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          mainRef.current?.focus({ preventScroll: true })
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-[70] focus:rounded-app-xs focus:bg-surface-container-high focus:px-3 focus:py-2 focus:text-sm focus:text-on-surface"
      >
        {t('shell.skipToMain')}
      </a>
      <AppBackdrop />
      {tab ? (
        <div className="glass-panel glass-chrome glass-chrome-end glass-chrome-stack absolute inset-x-0 top-0 z-30 rounded-none border-x-0 border-t-0">
          <TopBar
            title={t(tab.labelKey)}
            subtitle={hasSubTabs && subtab ? t(subtab.labelKey) : undefined}
            onOpenNav={() => setNavOpen(true)}
            chromeEnd={!hasSubTabs}
          />
          <SubTabBar tab={tab} />
        </div>
      ) : null}
      <main
        ref={mainRef}
        id="main"
        tabIndex={-1}
        className="relative isolate min-h-0 flex-1 pb-safe-bottom outline-none"
        style={chromeStyle}
      >
        <RouteErrorBoundary key={pathname} resetKey={pathname}>
          <Suspense
            fallback={
              <div
                role="status"
                aria-live="polite"
                aria-busy="true"
                className="relative flex h-full items-center justify-center text-sm text-on-surface-variant"
              >
                {t('common.loading')}
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </RouteErrorBoundary>
      </main>
      <RouteAnnouncer message={announcement} />
      <NavDrawer open={navOpen} onClose={() => setNavOpen(false)} />
    </div>
  )
}
