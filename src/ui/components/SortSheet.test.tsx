import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import type { SortDirection } from '@/lib/sort'
import { Button } from './Button'
import { SortButton, SortSheet, type SortOption } from './SortSheet'

const options: readonly SortOption<'opened' | 'symbol'>[] = [
  { value: 'opened', label: 'Opened' },
  { value: 'symbol', label: 'Symbol' },
]

function SheetHarness({ onClose = vi.fn() }: { onClose?: () => void }) {
  const [field, setField] = useState<'opened' | 'symbol'>('opened')
  const [direction, setDirection] = useState<SortDirection>('desc')
  return (
    <SortSheet
      open
      onClose={onClose}
      field={field}
      fieldOptions={options}
      onFieldChange={setField}
      direction={direction}
      onDirectionChange={setDirection}
    />
  )
}

describe('SortSheet', () => {
  it('shows the selected field and direction and reports changes', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<SheetHarness onClose={onClose} />, { wrapper: I18nProvider })

    expect(screen.getByRole('dialog', { name: 'Sort' })).toBeInTheDocument()
    const fieldGroup = screen.getByRole('radiogroup', { name: 'Sort by' })
    expect(within(fieldGroup).getByRole('radio', { name: 'Opened' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(within(fieldGroup).getByRole('radio', { name: 'Symbol' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(screen.getByRole('radio', { name: 'Descending' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await user.click(within(fieldGroup).getByRole('radio', { name: 'Symbol' }))
    expect(within(fieldGroup).getByRole('radio', { name: 'Symbol' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await user.click(screen.getByRole('radio', { name: 'Ascending' }))
    expect(screen.getByRole('radio', { name: 'Ascending' })).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('moves the selected field with arrow, Home and End keys and roving tabindex', async () => {
    const user = userEvent.setup()
    render(<SheetHarness />, { wrapper: I18nProvider })

    const fieldGroup = screen.getByRole('radiogroup', { name: 'Sort by' })
    const opened = within(fieldGroup).getByRole('radio', { name: 'Opened' })
    const symbol = within(fieldGroup).getByRole('radio', { name: 'Symbol' })
    expect(opened).toHaveAttribute('tabindex', '0')
    expect(symbol).toHaveAttribute('tabindex', '-1')

    opened.focus()
    await user.keyboard('{ArrowRight}')
    expect(symbol).toHaveAttribute('aria-checked', 'true')
    expect(symbol).toHaveAttribute('tabindex', '0')
    expect(symbol).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    expect(opened).toHaveAttribute('aria-checked', 'true')
    expect(opened).toHaveFocus()

    await user.keyboard('{ArrowUp}')
    expect(symbol).toHaveAttribute('aria-checked', 'true')
    expect(symbol).toHaveFocus()

    await user.keyboard('{Home}')
    expect(opened).toHaveAttribute('aria-checked', 'true')
    expect(opened).toHaveFocus()

    await user.keyboard('{End}')
    expect(symbol).toHaveAttribute('aria-checked', 'true')
    expect(symbol).toHaveFocus()

    await user.keyboard('{ArrowLeft}')
    expect(opened).toHaveAttribute('aria-checked', 'true')
    expect(opened).toHaveFocus()
  })
})

describe('SortButton', () => {
  it('shows the field with its direction in the accessible name', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const { rerender } = render(
      <SortButton fieldLabel="Opened" direction="desc" onClick={onClick} />,
      { wrapper: I18nProvider },
    )

    const button = screen.getByRole('button', { name: 'Sort: Opened, Descending' })
    expect(button).toHaveTextContent('Sort: Opened')
    expect(button).toHaveClass('max-w-[60%]', 'min-w-0', 'shrink')
    expect(within(button).getByText('Sort: Opened')).toHaveClass('min-w-0', 'truncate')
    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(<SortButton fieldLabel="Symbol" direction="asc" onClick={onClick} />)
    expect(screen.getByRole('button', { name: 'Sort: Symbol, Ascending' })).toBeInTheDocument()
  })

  it('keeps the full accessible name when a long Persian field label truncates', () => {
    render(
      <I18nProvider preference="fa">
        <SortButton
          fieldLabel="سود و زیان تحقق‌نیافته"
          direction="desc"
          onClick={() => undefined}
        />
      </I18nProvider>,
    )

    const button = screen.getByRole('button', {
      name: 'مرتب‌سازی: سود و زیان تحقق‌نیافته، نزولی',
    })
    expect(button).toHaveTextContent('مرتب‌سازی: سود و زیان تحقق‌نیافته')
    expect(button).toHaveClass('max-w-[60%]', 'min-w-0')
    expect(within(button).getByText('مرتب‌سازی: سود و زیان تحقق‌نیافته')).toHaveClass(
      'min-w-0',
      'truncate',
    )
  })

  it('keeps default buttons non-shrinking while opt-in buttons may shrink', () => {
    render(
      <I18nProvider>
        <Button>Default</Button>
        <Button allowShrink>Shrinkable</Button>
      </I18nProvider>,
    )

    expect(screen.getByRole('button', { name: 'Default' })).toHaveClass('shrink-0')
    expect(screen.getByRole('button', { name: 'Shrinkable' })).toHaveClass('min-w-0', 'shrink')
  })
})
