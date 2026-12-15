import { Suspense, useState, type CSSProperties } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useI18n } from '@/i18n/I18nContext'
import { findSubTab, findTab, tabs } from '@/navigation/tabs'
import { AppBackdrop } from './AppBackdrop'
import { NavDrawer } from './NavDrawer'
import { SubTabBar } from './SubTabBar'
import { TopBar } from './TopBar'

export function AppShell() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const [navOpen, setNavOpen] = useState(false)
  const tab = findTab(pathname) ?? tabs[0]
  const subtab = tab ? findSubTab(tab, pathname) : undefined
  const hasSubTabs = (tab?.subtabs.length ?? 0) >= 2

  const chromeStyle = {
    '--app-viewport-chrome-h': hasSubTabs
      ? 'calc(var(--app-topbar-safe-h) + var(--app-subtabbar-h))'
      : 'var(--app-topbar-safe-h)',
  } as CSSProperties

  return (
    <div className="relative isolate flex h-dvh flex-col overflow-hidden bg-background text-on-surface">
      <AppBackdrop />
      {tab ? (
        <div className="glass-chrome-stack absolute inset-x-0 top-0 z-30">
          <TopBar
            title={t(tab.labelKey)}
            subtitle={subtab ? t(subtab.labelKey) : undefined}
            onOpenNav={() => setNavOpen(true)}
            chromeEnd={!hasSubTabs}
          />
          <SubTabBar tab={tab} />
        </div>
      ) : null}
      <main className="relative isolate min-h-0 flex-1 pb-safe-bottom" style={chromeStyle}>
        <Suspense
          fallback={
            <div className="relative flex h-full items-center justify-center text-sm text-on-surface-variant">
              {t('common.loading')}
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <NavDrawer open={navOpen} onClose={() => setNavOpen(false)} />
    </div>
  )
}
