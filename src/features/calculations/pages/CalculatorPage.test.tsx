import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import { setPreferences } from '@/data/repositories/settings.repo'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { I18nProvider } from '@/i18n/I18nProvider'
import {
  resetCalculatorInputs,
  setCalculatorInput,
  type CalculatorInputs,
} from '../logic/calculatorInputs'
import { CalculatorPage } from './CalculatorPage'

function setInputs(inputs: CalculatorInputs) {
  resetCalculatorInputs()
  for (const [key, value] of Object.entries(inputs)) {
    setCalculatorInput(key as keyof CalculatorInputs, value)
  }
}

function renderPage() {
  render(
    <SettingsProvider>
      <I18nProvider>
        <MemoryRouter>
          <CalculatorPage docSlug="calculations" />
        </MemoryRouter>
      </I18nProvider>
    </SettingsProvider>,
  )
}

const fullInputs: CalculatorInputs = {
  risk: 100,
  entryPrice: 100,
  targetPrice: 115,
  stopPrice: 95,
  feePercent: 0.1,
  leverage: 10,
  maintenanceMarginPercent: 0.5,
  winRatePercent: 50,
}

describe('CalculatorPage', () => {
  afterEach(() => resetCalculatorInputs())

  it('renders the results the inputs support', async () => {
    setInputs(fullInputs)
    renderPage()

    expect(await screen.findByText('2.85RR')).toBeInTheDocument()
    expect(screen.getByText('26%')).toBeInTheDocument()
    expect(screen.getByText('Required margin')).toBeInTheDocument()
    expect(screen.getByText('Liquidation price')).toBeInTheDocument()
    expect(screen.queryByText('Realised RR')).not.toBeInTheDocument()
    expect(screen.getByText('Liquidation distance')).toBeInTheDocument()
    expect(screen.getByText('Recommended risk')).toBeInTheDocument()
    expect(screen.queryByText('Liquidation move')).not.toBeInTheDocument()
    expect(screen.queryByText('Exit distance')).not.toBeInTheDocument()
  })

  it('hides results that need missing inputs', async () => {
    setInputs({
      ...fullInputs,
      targetPrice: null,
      leverage: null,
      maintenanceMarginPercent: null,
    })
    renderPage()

    expect(await screen.findByText('Unit size')).toBeInTheDocument()
    expect(screen.queryByText('RR')).not.toBeInTheDocument()
    expect(screen.queryByText('Required margin')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('leads with the RR and required margin answer and a direction chip', async () => {
    setInputs(fullInputs)
    renderPage()

    const hero = (await screen.findByText('Results')).closest('section')
    expect(hero).not.toBeNull()
    const region = within(hero as HTMLElement)
    expect(region.getByText('2.85RR')).toBeInTheDocument()
    expect(region.getByText('Required margin')).toBeInTheDocument()
    expect(region.getByText('Long')).toBeInTheDocument()
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status')).toContainElement(region.getByText('2.85RR'))
  })

  it('groups the remaining results under Position, Levels and Edge', async () => {
    setInputs(fullInputs)
    renderPage()

    const position = (await screen.findByText('Position')).closest('section') as HTMLElement
    const levels = screen.getByText('Levels').closest('section') as HTMLElement
    const edge = screen.getByText('Edge').closest('section') as HTMLElement

    expect(within(position).getByText('Notional')).toBeInTheDocument()
    expect(within(position).getByText('Unit size')).toBeInTheDocument()
    expect(within(levels).getByText('Stop distance')).toBeInTheDocument()
    expect(within(levels).getByText('Liquidation price')).toBeInTheDocument()
    expect(within(edge).getByText('PnL')).toBeInTheDocument()
    expect(within(edge).getByText('Recommended risk')).toBeInTheDocument()

    const hero = screen.getByText('Results').closest('section') as HTMLElement
    expect(within(hero).queryByText('PnL')).not.toBeInTheDocument()
  })

  it('lets the combined distance values wrap', async () => {
    setInputs(fullInputs)
    renderPage()

    expect(await screen.findByText('5 · 5%')).toHaveClass('whitespace-normal')
    expect(screen.getByText('15 · 15%')).toHaveClass('whitespace-normal')
    expect(screen.getByText('9.5 · 9.5%')).toHaveClass('whitespace-normal')
  })

  it('shows a Short chip when the stop sits above the entry', async () => {
    setInputs({ ...fullInputs, targetPrice: 85, stopPrice: 105 })
    renderPage()

    expect(await screen.findByText('Short')).toBeInTheDocument()
  })

  it('shows the empty state when only a risk fallback is derivable', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, accountSize: 1000, riskPercent: 1 })
    setInputs({
      risk: null,
      entryPrice: 100,
      targetPrice: null,
      stopPrice: null,
      feePercent: 0.1,
      leverage: null,
      maintenanceMarginPercent: 0.5,
      winRatePercent: null,
    })
    renderPage()

    await waitFor(() => expect(screen.getByLabelText('Risk')).toHaveAttribute('placeholder', '10'))
    expect(screen.getByText('Not enough inputs yet')).toBeInTheDocument()
    expect(screen.queryByText('Position')).not.toBeInTheDocument()
  })

  it('shows the empty state when nothing can be calculated', async () => {
    setInputs({ ...fullInputs, entryPrice: null })
    renderPage()

    expect(await screen.findByText('Not enough inputs yet')).toBeInTheDocument()
  })

  it('clears the inputs and returns to the empty state', async () => {
    setInputs(fullInputs)
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('2.85RR')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear' }))

    expect(await screen.findByText('Not enough inputs yet')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('prefills fee per side and maintenance margin from preferences', async () => {
    renderPage()

    expect(await screen.findByDisplayValue('0.05')).toBeInTheDocument()
    expect(screen.getByLabelText('Leverage')).toHaveValue('')
    expect(screen.getByLabelText('Maintenance margin')).toHaveValue('0.5')
  })

  it('uses the calculated maximum leverage when empty and warns on a riskier one', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, accountSize: 1000, riskPercent: null })
    setInputs({ ...fullInputs, risk: null, leverage: null })
    const user = userEvent.setup()
    renderPage()

    const leverage = await screen.findByLabelText('Leverage')
    expect(leverage).toHaveAttribute('placeholder', '15')
    await waitFor(() =>
      expect(screen.getByLabelText('Risk')).toHaveAttribute('placeholder', '40.54'),
    )
    expect(screen.getByText('Maximum: 15×')).toBeInTheDocument()
    expect(screen.getByText('Using recommended 4.05%')).toBeInTheDocument()
    expect(screen.getByText('5.2% of account')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.type(leverage, '20')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'At 20× your position liquidates before the stop. Use 15× or less in isolated margin.',
    )
  })

  it('moves focus to the next field on Enter', async () => {
    const user = userEvent.setup()
    renderPage()

    const risk = await screen.findByLabelText('Risk')
    await user.click(risk)
    await user.type(risk, '250')
    await user.keyboard('{Enter}')

    expect(screen.getByLabelText('Entry price')).toHaveFocus()

    await user.type(screen.getByLabelText('Entry price'), '68200')
    await user.keyboard('{Enter}')

    expect(screen.getByLabelText('Target price')).toHaveFocus()
  })
})

describe('CalculatorPage risk fallbacks and unknown fee', () => {
  it('uses the account risk preference before Kelly and shows its hint', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, accountSize: 1000, riskPercent: 1 })
    setInputs({ ...fullInputs, risk: null, leverage: null })
    renderPage()
    await waitFor(() => expect(screen.getByLabelText('Risk')).toHaveAttribute('placeholder', '10'))
    expect(screen.getByText('Using account risk 1%')).toBeInTheDocument()
    expect(screen.getByText('1.28% of account')).toBeInTheDocument()
  })

  it('hides account fallbacks and margin share without an account size while currency risk sizes', async () => {
    setInputs({ ...fullInputs, risk: null })
    renderPage()
    expect(await screen.findByText('2.85RR')).toBeInTheDocument()
    expect(screen.getByLabelText('Risk')).not.toHaveAttribute('placeholder')
    expect(screen.queryByText(/of account/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Using recommended|Using account risk/)).not.toBeInTheDocument()
  })

  it('hides fee-dependent results when the fee is blank and Clear restores defaults', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, accountSize: 1000, riskPercent: 1 })
    setInputs({ ...fullInputs, feePercent: null, risk: null, leverage: null })
    const user = userEvent.setup()
    renderPage()
    expect(
      await screen.findByText('Enter a fee to see RR, position size, margin and PnL.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Maximum: 15×')).toBeInTheDocument()
    expect(screen.queryByText('2.85RR')).not.toBeInTheDocument()
    expect(screen.queryByText('Required margin')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Risk')).toHaveValue('')
    expect(screen.getByLabelText('Fee per side')).toHaveValue('')

    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(await screen.findByDisplayValue('0.05')).toBeInTheDocument()
    expect(screen.getByLabelText('Risk')).toHaveValue('')
    expect(screen.getByLabelText('Maintenance margin')).toHaveValue('0.5')
  })

  it('shows no target distance for a wrong-side target', async () => {
    setInputs({ ...fullInputs, risk: 100, targetPrice: 90 })
    renderPage()
    expect(await screen.findByText('Long')).toBeInTheDocument()
    expect(screen.queryByText('Target distance')).not.toBeInTheDocument()
    expect(screen.queryByText('RR')).not.toBeInTheDocument()
  })

  it('hides RR and break-even when fees exceed the target reward', async () => {
    setInputs({ ...fullInputs, feePercent: 20 })
    renderPage()

    expect(await screen.findByText('Long')).toBeInTheDocument()
    expect(screen.queryByText('RR')).not.toBeInTheDocument()
    expect(screen.queryByText('Break-even win rate')).not.toBeInTheDocument()
    expect(screen.queryByText('Expectancy')).not.toBeInTheDocument()
  })

  it('shows the empty state for a fee per side above 100%', async () => {
    setInputs({ ...fullInputs, feePercent: 100.1 })
    renderPage()

    expect(await screen.findByText('Not enough inputs yet')).toBeInTheDocument()
  })
})
