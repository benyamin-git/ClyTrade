import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { DOCS } from '@/docs/registry'
import { I18nProvider } from '@/i18n/I18nProvider'
import { DocsHomePage } from './DocsHomePage'

function renderPage() {
  render(
    <I18nProvider>
      <MemoryRouter>
        <DocsHomePage />
      </MemoryRouter>
    </I18nProvider>,
  )
}

describe('DocsHomePage', () => {
  it('features Getting Started and links to its guide', () => {
    renderPage()

    const featured = screen.getByRole('heading', { name: 'Getting Started' }).closest('section')
    expect(featured).not.toBeNull()
    expect(within(featured as HTMLElement).getByText('Start here')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Getting Started' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'New to ClyTrade? Start with what the app is, a typical trading session, and how the tabs fit together.',
      ),
    ).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Open guide' })).toHaveAttribute(
      'href',
      '/documentation/getting-started',
    )
  })

  it('groups the remaining eight guides in three sections', () => {
    renderPage()

    const start = screen.getByRole('heading', { name: 'Start here' }).closest('section')
    expect(start).not.toBeNull()
    const startScope = within(start as HTMLElement)
    expect(startScope.getAllByRole('listitem')).toHaveLength(1)
    expect(startScope.getByText('Trading Concepts & Terminology')).toBeInTheDocument()
    expect(startScope.queryByText('Getting Started')).not.toBeInTheDocument()
    expect(
      startScope.getByRole('link', { name: /Trading Concepts & Terminology/ }),
    ).toHaveAttribute('href', '/documentation/trading-concepts-and-terminology')

    const trading = screen.getByRole('heading', { name: 'Trading tools' }).closest('section')
    expect(trading).not.toBeNull()
    const tradingScope = within(trading as HTMLElement)
    expect(tradingScope.getAllByRole('listitem')).toHaveLength(4)
    for (const title of ['Position Calculator', 'Journal', 'Portfolio', 'Alerts']) {
      expect(tradingScope.getByText(title)).toBeInTheDocument()
    }
    expect(tradingScope.getByRole('link', { name: /Journal/ })).toHaveAttribute(
      'href',
      '/documentation/journal',
    )

    const reference = screen.getByRole('heading', { name: 'Reference' }).closest('section')
    expect(reference).not.toBeNull()
    const referenceScope = within(reference as HTMLElement)
    expect(referenceScope.getAllByRole('listitem')).toHaveLength(3)
    for (const title of ['Markets & Symbols', 'Filtering & Stats', 'Data & Backups']) {
      expect(referenceScope.getByText(title)).toBeInTheDocument()
    }
    expect(
      referenceScope.getByText(
        'How the Filters sheet combines conditions and which totals follow filters in each stats view.',
      ),
    ).toBeInTheDocument()
  })

  it('keeps every registered guide reachable', () => {
    renderPage()

    expect(DOCS).toHaveLength(9)
    expect(screen.getAllByRole('listitem')).toHaveLength(8)
    expect(screen.getByRole('heading', { name: 'Getting Started' })).toBeInTheDocument()
  })
})
