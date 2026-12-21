import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import type { SchedulerStatus } from '@/market/scheduler'
import { PortfolioPriceStatus } from './PortfolioPriceStatus'

function status(overrides: Partial<SchedulerStatus> = {}): SchedulerStatus {
  return {
    provider: 'auto',
    activeProvider: 'binance',
    lastSuccessAt: 1_700_000_000_000,
    nextAllowedAt: null,
    monthlyUsage: null,
    error: null,
    priceSource: 'live',
    unmappedCount: 0,
    ...overrides,
  }
}

describe('PortfolioPriceStatus', () => {
  it('shows a compact source, unmapped count, error and refresh wiring', async () => {
    const onRefresh = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(
      <I18nProvider>
        <PortfolioPriceStatus
          status={status({ unmappedCount: 2 })}
          refreshing={false}
          now={1_700_000_001_000}
          onRefresh={onRefresh}
        />
      </I18nProvider>,
    )
    expect(screen.getByText('Live prices · Binance')).toBeInTheDocument()
    expect(screen.getByText('2 holdings have no price mapping')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Refresh prices' }))
    expect(onRefresh).toHaveBeenCalledOnce()

    rerender(
      <I18nProvider>
        <PortfolioPriceStatus
          status={status({
            priceSource: 'cache',
            activeProvider: 'coingecko',
            error: 'network',
            nextAllowedAt: 1_700_000_030_000,
          })}
          refreshing={false}
          now={1_700_000_001_000}
          onRefresh={onRefresh}
        />
      </I18nProvider>,
    )
    expect(screen.getByText('Cached prices · CoinGecko')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Network error while refreshing prices.')
    expect(screen.getByRole('button', { name: 'Refresh prices' })).toBeDisabled()
  })

  it('shows no last-updated or cooldown copy while healthy', () => {
    render(
      <I18nProvider>
        <PortfolioPriceStatus
          status={status()}
          refreshing={false}
          now={1_700_000_001_000}
          onRefresh={vi.fn()}
        />
      </I18nProvider>,
    )
    expect(screen.queryByText(/Last updated/)).not.toBeInTheDocument()
    expect(screen.queryByText(/cooldown/)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows an indicator only when the last attempt fails', () => {
    const { rerender } = render(
      <I18nProvider>
        <PortfolioPriceStatus
          status={status()}
          refreshing={false}
          now={1_700_000_001_000}
          onRefresh={vi.fn()}
        />
      </I18nProvider>,
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    rerender(
      <I18nProvider>
        <PortfolioPriceStatus
          status={status({ error: 'timeout' })}
          refreshing={false}
          now={1_700_000_001_000}
          onRefresh={vi.fn()}
        />
      </I18nProvider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Price refresh timed out.')
  })

  it('disables refresh during manual cooldown without an error message', () => {
    render(
      <I18nProvider>
        <PortfolioPriceStatus
          status={status({
            error: 'manual-cooldown',
            nextAllowedAt: 1_700_000_030_000,
          })}
          refreshing={false}
          now={1_700_000_001_000}
          onRefresh={vi.fn()}
        />
      </I18nProvider>,
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh prices' })).toBeDisabled()
  })

  it('shows a truthful no-live-priced state without a dead refresh button', () => {
    render(
      <I18nProvider>
        <PortfolioPriceStatus
          status={status({ activeProvider: null, priceSource: null, lastSuccessAt: null })}
          refreshing={false}
          now={1_700_000_001_000}
          onRefresh={vi.fn()}
          hasTrackedRefs={false}
        />
      </I18nProvider>,
    )
    expect(screen.getByText('No live-priced holdings')).toBeInTheDocument()
    expect(screen.queryByText('No prices loaded yet')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Refresh prices' })).not.toBeInTheDocument()
  })
})
