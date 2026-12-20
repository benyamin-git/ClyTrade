import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lazy, type ComponentType } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { AppShell } from './AppShell'

function renderShell(path: string, child: React.ReactNode) {
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route index element={child} />
            <Route path="*" element={child} />
          </Route>
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )
}

describe('AppShell', () => {
  it('uses a neutral shell on the launch route without flashing Journal chrome', () => {
    renderShell('/', <p>Neutral content</p>)

    expect(screen.getByText('Neutral content')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Journal' })).not.toBeInTheDocument()
    expect(document.title).toBe('ClyTrade')
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument()
  })

  it('omits the Overview subtitle on a single-view tab', () => {
    renderShell('/calculations/overview', <p>Calculator body</p>)

    expect(screen.getByRole('heading', { name: 'Calculations' })).toBeInTheDocument()
    expect(screen.queryByText('Overview')).not.toBeInTheDocument()
  })

  it('renders the top bar and section tabs on one shared glass chrome material', () => {
    renderShell('/journal/overview', <p>Journal body</p>)

    const header = screen.getByRole('banner')
    const nav = screen.getByRole('navigation', { name: 'Journal sections' })
    const stack = header.parentElement
    expect(stack).toBe(nav.parentElement?.parentElement)
    expect(stack).toHaveClass('glass-panel', 'glass-chrome', 'glass-chrome-stack')
    expect(header).not.toHaveClass('glass-panel')
    expect(nav.parentElement).not.toHaveClass('glass-panel')
  })

  it('catches lazy route failures with localized recovery actions', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const BrokenPage = lazy(async () => {
      throw new Error('chunk failed')
    })
    const user = userEvent.setup()
    try {
      render(
        <I18nProvider>
          <MemoryRouter initialEntries={['/journal/overview']}>
            <Routes>
              <Route path="/" element={<AppShell />}>
                <Route path="journal/overview" element={<BrokenPage />} />
                <Route path="calculations/overview" element={<p>Calculator recovery</p>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </I18nProvider>,
      )

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Page failed to load')
      expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Go to Calculations' }))
      expect(await screen.findByText('Calculator recovery')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })

  it('announces a polite busy status while a lazy route loads', async () => {
    let resolvePage: ((module: { default: ComponentType }) => void) | undefined
    const PendingPage = lazy(
      () =>
        new Promise<{ default: ComponentType }>((resolve) => {
          resolvePage = resolve
        }),
    )
    renderShell('/journal/overview', <PendingPage />)

    const status = screen
      .getAllByRole('status')
      .find((element) => element.getAttribute('aria-busy') === 'true')
    expect(status).toBeDefined()
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(status).toHaveTextContent('Loading…')

    await act(async () => {
      resolvePage?.({ default: () => <p>Loaded page</p> })
      await Promise.resolve()
    })
    expect(await screen.findByText('Loaded page')).toBeInTheDocument()
  })
})
