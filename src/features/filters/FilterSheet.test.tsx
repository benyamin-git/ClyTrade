import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { TextField } from '@/ui/components/TextField'
import { FilterSheet, type FilterSectionSpec } from './FilterSheet'

function makeSections(): FilterSectionSpec[] {
  return [
    { id: 'market', title: 'Market', count: 2, children: <p>Market body</p> },
    { id: 'tags', title: 'Tags', count: 0, children: <p>Tags body</p> },
  ]
}

function renderSheet(
  overrides: {
    open?: boolean
    onClose?: () => void
    sections?: readonly FilterSectionSpec[]
    onClearAll?: () => void
  } = {},
) {
  const sections = overrides.sections ?? makeSections()
  const result = render(
    <FilterSheet
      open={overrides.open ?? true}
      onClose={overrides.onClose ?? (() => {})}
      sections={sections}
      onClearAll={overrides.onClearAll ?? (() => {})}
    />,
    { wrapper: I18nProvider },
  )
  const rerender = (open: boolean, nextSections: readonly FilterSectionSpec[] = sections) =>
    result.rerender(
      <FilterSheet
        open={open}
        onClose={overrides.onClose ?? (() => {})}
        sections={nextSections}
        onClearAll={overrides.onClearAll ?? (() => {})}
      />,
    )
  return { ...result, rerender }
}

describe('FilterSheet', () => {
  it('renders the sheet title', () => {
    renderSheet()

    expect(screen.getByText('Filters')).toBeInTheDocument()
  })

  it('renders every section header and only non-zero count badges', () => {
    renderSheet()

    expect(screen.getByRole('button', { name: /Market/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tags/ })).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('starts collapsed unless a section has an active count', () => {
    renderSheet()

    expect(screen.getByText('Market body')).toBeInTheDocument()
    expect(screen.queryByText('Tags body')).not.toBeInTheDocument()
  })

  it('collapses a section when its header is clicked', async () => {
    const user = userEvent.setup()
    renderSheet()

    await user.click(screen.getByRole('button', { name: /Market/ }))

    expect(screen.queryByText('Market body')).not.toBeInTheDocument()
  })

  it('remembers a section toggle across close and reopen', async () => {
    const user = userEvent.setup()
    const { rerender } = renderSheet()

    await user.click(screen.getByRole('button', { name: /Tags/ }))
    expect(screen.getByText('Tags body')).toBeInTheDocument()

    rerender(false)
    expect(screen.queryByText('Tags body')).not.toBeInTheDocument()

    rerender(true)
    expect(screen.getByText('Tags body')).toBeInTheDocument()
    expect(screen.getByText('Market body')).toBeInTheDocument()
  })

  it('auto-opens an active section on the first open and keeps manual toggles afterwards', async () => {
    const user = userEvent.setup()
    const inactive: FilterSectionSpec[] = [
      { id: 'market', title: 'Market', count: 0, children: <p>Market body</p> },
      { id: 'tags', title: 'Tags', count: 0, children: <p>Tags body</p> },
    ]
    const active: FilterSectionSpec[] = [
      { id: 'market', title: 'Market', count: 2, children: <p>Market body</p> },
      { id: 'tags', title: 'Tags', count: 0, children: <p>Tags body</p> },
    ]
    const { rerender } = renderSheet({ open: false, sections: inactive })

    expect(screen.queryByText('Market body')).not.toBeInTheDocument()

    rerender(true, active)
    expect(screen.getByText('Market body')).toBeInTheDocument()
    expect(screen.queryByText('Tags body')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Market/ }))
    expect(screen.queryByText('Market body')).not.toBeInTheDocument()

    rerender(false, active)
    rerender(true, active)
    expect(screen.queryByText('Market body')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Tags/ }))
    expect(screen.getByText('Tags body')).toBeInTheDocument()
  })

  it('calls onClearAll when Clear all is clicked', async () => {
    const user = userEvent.setup()
    const onClearAll = vi.fn()
    renderSheet({ onClearAll })

    await user.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(onClearAll).toHaveBeenCalledTimes(1)
  })

  it('calls onClose when Done is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderSheet({ onClose })

    await user.click(screen.getByRole('button', { name: 'Done' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders nothing when closed', () => {
    renderSheet({ open: false })

    expect(screen.queryByText('Filters')).not.toBeInTheDocument()
  })

  it('moves focus to the next field on Enter', async () => {
    const user = userEvent.setup()
    renderSheet({
      sections: [
        {
          id: 'fields',
          title: 'Fields',
          count: 2,
          children: (
            <div>
              <TextField label="First field" value="" onChange={() => {}} />
              <TextField label="Second field" value="" onChange={() => {}} />
            </div>
          ),
        },
      ],
    })

    const first = screen.getByLabelText('First field')
    first.focus()
    await user.keyboard('{Enter}')

    expect(screen.getByLabelText('Second field')).toHaveFocus()
    expect(first).toHaveAttribute('enterkeyhint', 'next')
  })
})
