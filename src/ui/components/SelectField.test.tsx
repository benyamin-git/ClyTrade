import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { SelectField, type SelectOption } from './SelectField'
import { Sheet } from './Sheet'

type Market = 'btc' | 'eth' | 'sol'

const options: readonly SelectOption<Market>[] = [
  { value: 'btc', label: 'Bitcoin' },
  { value: 'eth', label: 'Ethereum' },
  { value: 'sol', label: 'Solana' },
]

describe('SelectField', () => {
  it('renders a labelled combobox showing the selected label', () => {
    render(<SelectField label="Market" value="btc" options={options} onChange={() => {}} />)

    const trigger = screen.getByRole('combobox', { name: 'Market' })
    expect(trigger).toHaveTextContent('Bitcoin')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('opens a listbox and reports the clicked option', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SelectField label="Market" value="btc" options={options} onChange={onChange} />)

    const trigger = screen.getByRole('combobox', { name: 'Market' })
    await user.click(trigger)

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('listbox', { name: 'Market' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Bitcoin' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('option', { name: 'Ethereum' })).toHaveAttribute(
      'aria-selected',
      'false',
    )

    await user.click(screen.getByRole('option', { name: 'Ethereum' }))

    expect(onChange).toHaveBeenCalledWith('eth')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('supports arrow keys, Home and End, and selects with Enter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SelectField label="Market" value="btc" options={options} onChange={onChange} />)

    const trigger = screen.getByRole('combobox', { name: 'Market' })
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    const listbox = screen.getByRole('listbox')
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Bitcoin' }).id,
    )

    await user.keyboard('{ArrowDown}')
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Ethereum' }).id,
    )

    await user.keyboard('{End}')
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Solana' }).id,
    )

    await user.keyboard('{Home}')
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Bitcoin' }).id,
    )

    await user.keyboard('{ArrowUp}')
    const last = screen.getByRole('option', { name: 'Solana' })
    expect(trigger).toHaveAttribute('aria-activedescendant', last.id)
    await user.keyboard('{Enter}')

    expect(onChange).toHaveBeenCalledWith('sol')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(within(document.body).queryByRole('listbox')).not.toBeInTheDocument()
    expect(listbox).not.toBeInTheDocument()
  })

  it('closes on Escape without selecting or closing an enclosing dialog', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const documentKeys: string[] = []
    const onDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
      documentKeys.push(event.key)
    }
    document.addEventListener('keydown', onDocumentKeyDown)
    try {
      render(<SelectField label="Market" value="btc" options={options} onChange={onChange} />)

      const trigger = screen.getByRole('combobox', { name: 'Market' })
      await user.click(trigger)
      await user.keyboard('{ArrowDown}{Escape}')

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(onChange).not.toHaveBeenCalled()
      expect(documentKeys).not.toContain('Escape')
      expect(trigger).toHaveFocus()
    } finally {
      document.removeEventListener('keydown', onDocumentKeyDown)
    }
  })

  it('closes on an outside pointer press', async () => {
    const user = userEvent.setup()
    render(
      <>
        <SelectField label="Market" value="btc" options={options} onChange={() => {}} />
        <button type="button">Outside</button>
      </>,
    )

    await user.click(screen.getByRole('combobox', { name: 'Market' }))
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Outside' }))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('jumps to a matching option by typing and selects it with Enter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SelectField label="Market" value="btc" options={options} onChange={onChange} />)

    const trigger = screen.getByRole('combobox', { name: 'Market' })
    trigger.focus()
    await user.keyboard('so')

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Solana' }).id,
    )

    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith('sol')
  })

  it('cycles through options sharing a prefix when the same key is repeated', async () => {
    const user = userEvent.setup()
    const letters: readonly SelectOption<'alpha' | 'alpine' | 'beta'>[] = [
      { value: 'alpha', label: 'Alpha' },
      { value: 'alpine', label: 'Alpine' },
      { value: 'beta', label: 'Beta' },
    ]
    render(<SelectField label="Letter" value="beta" options={letters} onChange={() => {}} />)

    const trigger = screen.getByRole('combobox', { name: 'Letter' })
    trigger.focus()
    await user.keyboard('a')
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Alpha' }).id,
    )

    await user.keyboard('a')
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Alpine' }).id,
    )
  })

  it('does not open when disabled', async () => {
    const user = userEvent.setup()
    render(
      <SelectField label="Market" value="btc" options={options} onChange={() => {}} disabled />,
    )

    const trigger = screen.getByRole('combobox', { name: 'Market' })
    expect(trigger).toBeDisabled()
    await user.click(trigger)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('closes the menu when another modal opens above its sheet', async () => {
    const user = userEvent.setup()
    function Harness({ second }: { second: boolean }) {
      return (
        <>
          <Sheet open onClose={() => {}} title="Filters">
            <SelectField label="Market" value="btc" options={options} onChange={() => {}} />
          </Sheet>
          <Sheet open={second} onClose={() => {}} title="Discard changes?">
            <p>Confirm discard</p>
          </Sheet>
        </>
      )
    }
    const { rerender } = render(<Harness second={false} />, { wrapper: I18nProvider })

    await user.click(screen.getByRole('combobox', { name: 'Market' }))
    expect(screen.getByRole('listbox', { name: 'Market' })).toBeInTheDocument()

    rerender(<Harness second />)
    await waitFor(() =>
      expect(screen.queryByRole('listbox', { name: 'Market' })).not.toBeInTheDocument(),
    )
  })
})
