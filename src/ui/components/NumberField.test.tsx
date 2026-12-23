import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { NumberField, type NumberUnitOption } from './NumberField'

const unitOptions: readonly NumberUnitOption[] = [
  { value: 'percent', label: '%' },
  { value: 'currency', label: '$' },
]

describe('NumberField', () => {
  it('re-displays the value when the unit changes', () => {
    const { rerender } = render(
      <NumberField
        label="Risk"
        value={1}
        onChange={() => {}}
        unitOptions={unitOptions}
        unitValue="percent"
        onUnitChange={() => {}}
      />,
      { wrapper: I18nProvider },
    )
    expect(screen.getByLabelText('Risk')).toHaveValue('1')

    rerender(
      <NumberField
        label="Risk"
        value={10}
        onChange={() => {}}
        unitOptions={unitOptions}
        unitValue="currency"
        onUnitChange={() => {}}
      />,
    )

    expect(screen.getByLabelText('Risk')).toHaveValue('10')
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
  })

  it('associates an error with the input', () => {
    render(
      <NumberField
        label="Risk"
        value={1}
        onChange={() => {}}
        error="Must be at least 10"
        min={10}
      />,
      { wrapper: I18nProvider },
    )

    const input = screen.getByLabelText('Risk')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Must be at least 10')
  })

  it('keeps numeric values left-to-right in RTL layouts', () => {
    render(
      <div dir="rtl" lang="fa">
        <NumberField label="ریسک" value={1234.5} onChange={() => {}} unit="%" />
      </div>,
      { wrapper: I18nProvider },
    )

    const input = screen.getByLabelText('ریسک')
    expect(input).toHaveAttribute('dir', 'ltr')
    expect(input).toHaveValue('1234.5')
  })

  it('reports the selected unit', async () => {
    const user = userEvent.setup()
    const onUnitChange = vi.fn()
    render(
      <NumberField
        label="Risk"
        value={1}
        onChange={() => {}}
        unitOptions={unitOptions}
        unitValue="percent"
        onUnitChange={onUnitChange}
      />,
      { wrapper: I18nProvider },
    )

    const toggle = screen.getByRole('button', { name: 'Switch Risk unit (currently %)' })
    expect(toggle).toHaveTextContent('%')

    await user.click(toggle)
    expect(onUnitChange).toHaveBeenCalledWith('currency')
  })

  it('resets unparseable blur text to the controlled value', async () => {
    const user = userEvent.setup()
    render(<NumberField label="Risk" value={5} onChange={() => {}} />, {
      wrapper: I18nProvider,
    })
    const input = screen.getByLabelText('Risk')

    await user.clear(input)
    await user.type(input, 'abc')
    expect(input).toHaveValue('abc')

    await user.tab()
    expect(input).toHaveValue('5')
  })

  it('renders an empty field for a non-finite value', () => {
    render(<NumberField label="Risk" value={Number.POSITIVE_INFINITY} onChange={() => {}} />, {
      wrapper: I18nProvider,
    })

    expect(screen.getByLabelText('Risk')).toHaveValue('')
  })

  it('syncs the display when the value prop changes externally', () => {
    const { rerender } = render(<NumberField label="Risk" value={1} onChange={() => {}} />, {
      wrapper: I18nProvider,
    })
    expect(screen.getByLabelText('Risk')).toHaveValue('1')

    rerender(<NumberField label="Risk" value={42} onChange={() => {}} />)

    expect(screen.getByLabelText('Risk')).toHaveValue('42')
  })

  it('keeps in-progress text while the parent echoes the parsed value', async () => {
    const user = userEvent.setup()
    function Controlled() {
      const [value, setValue] = useState<number | null>(null)
      return <NumberField label="Risk" value={value} onChange={setValue} />
    }
    render(<Controlled />, { wrapper: I18nProvider })

    await user.type(screen.getByLabelText('Risk'), '1.50')
    expect(screen.getByLabelText('Risk')).toHaveValue('1.50')
  })
  it('keeps an out-of-range value on blur when rejectOutOfRange is set', async () => {
    const user = userEvent.setup()
    function Controlled() {
      const [value, setValue] = useState<number | null>(5)
      return <NumberField label="Risk" value={value} onChange={setValue} min={0} rejectOutOfRange />
    }
    render(<Controlled />, { wrapper: I18nProvider })

    const input = screen.getByLabelText('Risk')
    await user.clear(input)
    await user.type(input, '-1')
    await user.tab()

    expect(input).toHaveValue('-1')
  })

  it('restores the value when allowEmpty is false', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberField label="Leverage" value={10} onChange={onChange} allowEmpty={false} />, {
      wrapper: I18nProvider,
    })
    const input = screen.getByLabelText('Leverage')
    await user.clear(input)
    await user.tab()
    expect(input).toHaveValue('10')
  })

  it('reports when invalid blur restores the previous value', async () => {
    const user = userEvent.setup()
    const onInvalidBlurRestore = vi.fn()
    render(
      <NumberField
        label="Risk"
        value={5}
        onChange={() => {}}
        onInvalidBlurRestore={onInvalidBlurRestore}
      />,
      { wrapper: I18nProvider },
    )
    const input = screen.getByLabelText('Risk')

    await user.clear(input)
    await user.type(input, 'abc')
    await user.tab()
    expect(onInvalidBlurRestore).toHaveBeenCalledTimes(1)

    await user.clear(input)
    await user.type(input, '7')
    await user.tab()
    expect(onInvalidBlurRestore).toHaveBeenCalledTimes(1)
  })

  it('reports valid, empty and invalid parse states and restores invalid blur text', async () => {
    const user = userEvent.setup()
    const onParseStateChange = vi.fn()
    render(
      <NumberField
        label="Risk"
        value={5}
        onChange={() => {}}
        onParseStateChange={onParseStateChange}
      />,
      { wrapper: I18nProvider },
    )
    const input = screen.getByLabelText('Risk')

    await user.type(input, '0')
    expect(onParseStateChange).toHaveBeenLastCalledWith('valid')

    await user.clear(input)
    expect(onParseStateChange).toHaveBeenLastCalledWith('empty')

    await user.type(input, 'abc')
    expect(onParseStateChange).toHaveBeenLastCalledWith('invalid')

    await user.tab()
    expect(input).toHaveValue('5')
    expect(onParseStateChange).toHaveBeenLastCalledWith('valid')
  })

  it('reports an empty parse state when invalid text clears to a null value', async () => {
    const user = userEvent.setup()
    const onParseStateChange = vi.fn()
    render(
      <NumberField
        label="Risk"
        value={null}
        onChange={() => {}}
        onParseStateChange={onParseStateChange}
      />,
      { wrapper: I18nProvider },
    )
    const input = screen.getByLabelText('Risk')

    await user.type(input, 'abc')
    onParseStateChange.mockClear()
    await user.tab()
    expect(input).toHaveValue('')
    expect(onParseStateChange).toHaveBeenLastCalledWith('empty')
  })
})

describe('NumberField nullable clearing', () => {
  it('emits null when an empty field is blurred', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberField label="Risk" value={5} onChange={onChange} />, {
      wrapper: I18nProvider,
    })
    const input = screen.getByLabelText('Risk')
    await user.clear(input)
    onChange.mockClear()
    await user.tab()
    expect(onChange).toHaveBeenCalledWith(null)
  })
})
