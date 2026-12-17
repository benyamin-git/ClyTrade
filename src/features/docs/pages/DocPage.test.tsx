import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { DocPage } from './DocPage'

function renderPage(slug: string) {
  return render(
    <MemoryRouter>
      <I18nProvider>
        <DocPage slug={slug} />
      </I18nProvider>
    </MemoryRouter>,
  )
}

describe('DocPage', () => {
  it('renders the guide title once above its body', () => {
    const { container } = renderPage('getting-started')

    expect(screen.getAllByRole('heading', { name: 'Getting Started', level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'What ClyTrade is', level: 2 })).toBeInTheDocument()
    expect(container.querySelector('.glass-panel')).toBeNull()
  })

  it('renders nothing for an unknown slug', () => {
    const { container } = renderPage('missing')

    expect(container).toBeEmptyDOMElement()
  })
})
