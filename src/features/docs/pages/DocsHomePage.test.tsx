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

    expect(screen.getByText('Start here')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Getting Started' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'New to ClyTrade? Begin with what the app is, how a typical session flows, and how to move around.',
      ),
    ).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Open guide' })).toHaveAttribute(
      'href',
      '/documentation/getting-started',
    )
  })

  it('keeps three Basics docs and excludes the featured guide there', () => {
    renderPage()

    const basics = screen.getByText('Basics').closest('section')
    expect(basics).not.toBeNull()

    const basicsScope = within(basics as HTMLElement)
    expect(basicsScope.getAllByRole('listitem')).toHaveLength(3)
    expect(basicsScope.getByText('Design Philosophy')).toBeInTheDocument()
    expect(basicsScope.getByText('AI Usage')).toBeInTheDocument()
    expect(basicsScope.getByText('Platforms & Releases')).toBeInTheDocument()
    expect(basicsScope.queryByText('Getting Started')).not.toBeInTheDocument()
    expect(basicsScope.getByRole('link', { name: /Design Philosophy/ })).toHaveAttribute(
      'href',
      '/documentation/design-philosophy',
    )

    const features = screen.getByText('Features').closest('section')
    const calculators = screen.getByText('Calculators').closest('section')
    expect(features).not.toBeNull()
    expect(calculators).not.toBeNull()
    expect(within(features as HTMLElement).getAllByRole('listitem')).toHaveLength(8)
    expect(within(calculators as HTMLElement).getAllByRole('listitem')).toHaveLength(1)
  })

  it('keeps every registered guide reachable', () => {
    renderPage()

    expect(DOCS).toHaveLength(13)
    expect(screen.getAllByRole('listitem')).toHaveLength(12)
    expect(screen.getByRole('heading', { name: 'Getting Started' })).toBeInTheDocument()
  })
})
