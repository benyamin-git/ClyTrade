import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import type { SortDirection } from '@/lib/sort'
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
    expect(screen.getByRole('button', { name: 'Opened' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Symbol' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('radio', { name: 'Descending' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await user.click(screen.getByRole('button', { name: 'Symbol' }))
    expect(screen.getByRole('button', { name: 'Symbol' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('radio', { name: 'Ascending' }))
    expect(screen.getByRole('radio', { name: 'Ascending' })).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledTimes(1)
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

    expect(screen.getByRole('button', { name: 'Sort: Opened, Descending' })).toHaveTextContent(
      'Sort: Opened',
    )
    await user.click(screen.getByRole('button', { name: 'Sort: Opened, Descending' }))
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(<SortButton fieldLabel="Symbol" direction="asc" onClick={onClick} />)
    expect(screen.getByRole('button', { name: 'Sort: Symbol, Ascending' })).toBeInTheDocument()
  })
})
