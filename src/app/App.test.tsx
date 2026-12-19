import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import { setPreferences } from '@/data/repositories/settings.repo'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { routes } from './router'
import { SettingsI18nBridge } from './SettingsI18nBridge'

function renderApp(initialPath = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] })
  render(
    <ThemeProvider>
      <SettingsProvider>
        <SettingsI18nBridge>
          <RouterProvider router={router} />
        </SettingsI18nBridge>
      </SettingsProvider>
    </ThemeProvider>,
  )
  return router
}

describe('App', () => {
  it('opens on the calculator', async () => {
    renderApp()
    expect(await screen.findByRole('heading', { name: 'Position Calculator' })).toBeInTheDocument()
    expect(
      await screen.findByText('Enter what you have and leave the rest blank'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Inputs' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Results' })).not.toBeInTheDocument()
  })

  it('navigates between tabs through the drawer', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { name: 'Position Calculator' })

    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    await user.click(screen.getByRole('link', { name: 'Journal' }))

    expect(await screen.findByText('No trades yet')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Journal' })).toBeInTheDocument()
  })

  it('switches subtabs within a tab', async () => {
    const user = userEvent.setup()
    renderApp('/journal/overview')
    await screen.findByText('No trades yet')

    await user.click(screen.getByRole('link', { name: 'Stats' }))
    expect(await screen.findByRole('link', { name: 'Go to Journal overview' })).toBeInTheDocument()
  })

  it('opens the documentation tab with Home and guide pages', async () => {
    const user = userEvent.setup()
    renderApp('/documentation/home')

    expect(
      await screen.findByRole('heading', { name: 'Trading Concepts & Terminology' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Open guide' }))
    expect(
      await screen.findByRole('heading', { name: 'Trading Concepts & Terminology', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Trades and positions' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Home' }))
    expect(
      await screen.findByRole('heading', { name: 'Trading Concepts & Terminology' }),
    ).toBeInTheDocument()
  })

  it('opens the calculator guide from its help button', async () => {
    const user = userEvent.setup()
    renderApp('/calculations/overview')
    await screen.findByRole('heading', { name: 'Position Calculator' })

    await user.click(screen.getByRole('button', { name: 'About Calculations' }))
    expect(
      await screen.findByRole('heading', { name: 'Calculations', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText('What it does')).toBeInTheDocument()
    expect(document.title).toContain('Documentation')
  })

  it('redirects unknown routes to the default calculator', async () => {
    renderApp('/does-not-exist')
    expect(await screen.findByRole('heading', { name: 'Position Calculator' })).toBeInTheDocument()
  })

  it('renders the app-wide glass field behind the page', async () => {
    renderApp('/journal/overview')
    await screen.findByText('No trades yet')

    const backdrop = document.querySelector('.glass-backdrop')
    expect(backdrop).toHaveAttribute('aria-hidden', 'true')
    expect(backdrop?.querySelector('.glass-backdrop-pool')).not.toBeNull()
    expect(backdrop?.querySelector('.glass-backdrop-vignette')).not.toBeNull()
    expect(backdrop?.querySelector('.glass-backdrop-noise')).not.toBeNull()
  })

  it('renders persian when the stored preference is persian', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'fa' })
    renderApp()
    expect(await screen.findByRole('heading', { name: 'ماشین‌حساب موقعیت' })).toBeInTheDocument()
    expect(await screen.findByText('ژورنال')).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })
})

describe('App shell navigation and focus', () => {
  it('updates the localized document title and announces route changes', async () => {
    const user = userEvent.setup()
    renderApp('/journal/overview')
    await screen.findByText('No trades yet')

    expect(document.title).toContain('Journal')
    expect(document.title).toContain('Overview')
    expect(document.title).toContain('ClyTrade')
    expect(document.getElementById('main')).not.toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    await user.click(screen.getByRole('link', { name: 'Stats' }))
    await screen.findByRole('link', { name: 'Go to Journal overview' })

    expect(document.title).toContain('Stats')
    expect(document.title).toContain('ClyTrade')
    expect(document.getElementById('main')).toHaveFocus()
    expect(screen.getByTestId('route-announcer')).toHaveTextContent('Stats')
  })

  it('offers a skip link that moves focus to main', async () => {
    const user = userEvent.setup()
    renderApp('/journal/overview')
    await screen.findByText('No trades yet')

    const skip = screen.getByRole('link', { name: 'Skip to main content' })
    await user.tab()
    expect(skip).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(document.getElementById('main')).toHaveFocus()
  })

  it('keeps the skip link as the first Tab stop on routes with subtabs', async () => {
    const user = userEvent.setup()
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
    try {
      renderApp('/journal/overview')
      await screen.findByText('No trades yet')
      expect(scrollIntoView).not.toHaveBeenCalled()

      const skip = screen.getByRole('link', { name: 'Skip to main content' })
      await user.tab()
      expect(skip).toHaveFocus()
    } finally {
      scrollIntoView.mockRestore()
    }
  })
})
