import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PortfolioTreemap, type PortfolioMapItem } from './PortfolioTreemap'

function item(
  overrides: Partial<PortfolioMapItem> & Pick<PortfolioMapItem, 'id'>,
): PortfolioMapItem {
  return {
    symbol: 'BTC',
    value: 100,
    pnl: 10,
    sharePercent: 100,
    ...overrides,
  }
}

describe('PortfolioTreemap', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders a labelled image for a single holding', () => {
    render(<PortfolioTreemap items={[item({ id: 'btc' })]} currency="USD" label="Portfolio map" />)

    expect(screen.getByRole('img', { name: 'Portfolio map' })).toBeInTheDocument()
  })

  it('keys duplicate symbols by asset id without React warnings', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    render(
      <PortfolioTreemap
        items={[
          item({ id: 'btc-spot', symbol: 'BTC', value: 300 }),
          item({ id: 'btc-perp', symbol: 'BTC', value: 100 }),
        ]}
        currency="USD"
        label="Portfolio map"
      />,
    )

    expect(screen.getByRole('img', { name: 'Portfolio map' })).toBeInTheDocument()
    const duplicateKeyWarnings = errorSpy.mock.calls.filter((call) =>
      call.some((argument) => typeof argument === 'string' && argument.includes('same key')),
    )
    expect(duplicateKeyWarnings).toEqual([])
  })

  it('renders nothing when no holding has a positive value', () => {
    const { container } = render(
      <PortfolioTreemap
        items={[item({ id: 'zero', value: 0 }), item({ id: 'negative', value: -1 })]}
        currency="USD"
        label="Portfolio map"
      />,
    )

    expect(container).toBeEmptyDOMElement()
  })
})
