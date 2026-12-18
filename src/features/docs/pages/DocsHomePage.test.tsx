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
  it('features Trading Concepts & Terminology and links to its guide', () => {
    renderPage()

    const featured = screen
      .getByRole('heading', { name: 'Trading Concepts & Terminology' })
      .closest('section')
    expect(featured).not.toBeNull()
    expect(within(featured as HTMLElement).getByText('Start here')).toBeInTheDocument()
    expect(
      screen.getByText('Start with the trading terms and synonyms used throughout the app.'),
    ).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Open guide' })).toHaveAttribute(
      'href',
      '/documentation/trading-concepts-and-terminology',
    )
  })

  it('groups the remaining six guides in two sections', () => {
    renderPage()

    expect(screen.queryByRole('heading', { name: 'Start here' })).not.toBeInTheDocument()

    const trading = screen.getByRole('heading', { name: 'Trading tools' }).closest('section')
    expect(trading).not.toBeNull()
    const tradingScope = within(trading as HTMLElement)
    expect(tradingScope.getAllByRole('listitem')).toHaveLength(4)
    for (const title of ['Calculations', 'Journal', 'Portfolio', 'Alerts']) {
      expect(tradingScope.getByText(title)).toBeInTheDocument()
    }
    expect(tradingScope.getByRole('link', { name: /Journal/ })).toHaveAttribute(
      'href',
      '/documentation/journal',
    )

    const reference = screen.getByRole('heading', { name: 'Reference' }).closest('section')
    expect(reference).not.toBeNull()
    const referenceScope = within(reference as HTMLElement)
    expect(referenceScope.getAllByRole('listitem')).toHaveLength(2)
    for (const title of ['Other', 'Data & Backups']) {
      expect(referenceScope.getByText(title)).toBeInTheDocument()
    }
    expect(
      referenceScope.getByText(
        'Terminology usage, calculator fallbacks, markets and symbols, filtering and stats.',
      ),
    ).toBeInTheDocument()
  })

  it('keeps every registered guide reachable', () => {
    renderPage()

    expect(DOCS).toHaveLength(7)
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
    expect(
      screen.getByRole('heading', { name: 'Trading Concepts & Terminology' }),
    ).toBeInTheDocument()
  })
})
