import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DOCS } from '@/docs/registry'
import { I18nProvider } from '@/i18n/I18nProvider'
import { DocumentationPage } from './DocumentationPage'

function renderPage() {
  render(
    <I18nProvider>
      <DocumentationPage />
    </I18nProvider>,
  )
}

describe('DocumentationPage', () => {
  it('features Getting Started and opens it in the reader', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(screen.getByText('Start here')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Getting Started' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'New to ClyTrade? Begin with what the app is, how a typical session flows, and how to move around.',
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open guide' }))

    const dialog = await screen.findByRole('dialog', { name: 'Getting Started' })
    expect(within(dialog).getAllByRole('heading', { name: 'Getting Started' })).toHaveLength(2)
    expect(within(dialog).getByText('The idea')).toBeInTheDocument()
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
