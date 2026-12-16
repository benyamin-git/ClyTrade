import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CollapsibleSection } from './CollapsibleSection'

describe('CollapsibleSection', () => {
  it('is expanded by default and shows its children', () => {
    render(
      <CollapsibleSection title="Asset types">
        <p>Body content</p>
      </CollapsibleSection>,
    )

    expect(screen.getByRole('button', { name: /Asset types/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByText('Body content')).toBeInTheDocument()
  })

  it('collapses and expands when toggled', async () => {
    const user = userEvent.setup()
    render(
      <CollapsibleSection title="Asset types">
        <p>Body content</p>
      </CollapsibleSection>,
    )

    await user.click(screen.getByRole('button', { name: /Asset types/ }))
    expect(screen.getByRole('button', { name: /Asset types/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByText('Body content')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Asset types/ }))
    expect(screen.getByRole('button', { name: /Asset types/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByText('Body content')).toBeInTheDocument()
  })

  it('can start collapsed via defaultOpen', () => {
    render(
      <CollapsibleSection title="Asset types" defaultOpen={false}>
        <p>Body content</p>
      </CollapsibleSection>,
    )

    expect(screen.getByRole('button', { name: /Asset types/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByText('Body content')).not.toBeInTheDocument()
  })

  it('renders the count when provided', () => {
    render(
      <CollapsibleSection title="Asset types" count={3}>
        <p>Body content</p>
      </CollapsibleSection>,
    )

    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('omits the count when not provided', () => {
    render(
      <CollapsibleSection title="Asset types">
        <p>Body content</p>
      </CollapsibleSection>,
    )

    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('hides the count badge when the count is zero', () => {
    render(
      <CollapsibleSection title="Asset types" count={0}>
        <p>Body content</p>
      </CollapsibleSection>,
    )

    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('starts open when autoOpen even though defaultOpen is false', () => {
    render(
      <CollapsibleSection title="Asset types" defaultOpen={false} autoOpen>
        <p>Body content</p>
      </CollapsibleSection>,
    )

    expect(screen.getByRole('button', { name: /Asset types/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByText('Body content')).toBeInTheDocument()
  })

  it('respects a user toggle after auto-open', async () => {
    const user = userEvent.setup()
    render(
      <CollapsibleSection title="Asset types" defaultOpen={false} autoOpen>
        <p>Body content</p>
      </CollapsibleSection>,
    )

    await user.click(screen.getByRole('button', { name: /Asset types/ }))
    expect(screen.getByRole('button', { name: /Asset types/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })
})

describe('CollapsibleSection accessibility state', () => {
  it('omits aria-controls when collapsed and keeps one panel id across toggles', async () => {
    const user = userEvent.setup()
    render(
      <CollapsibleSection title="Asset types">
        <p>Body content</p>
      </CollapsibleSection>,
    )

    const button = screen.getByRole('button', { name: /Asset types/ })
    const panelId = button.getAttribute('aria-controls')
    expect(panelId).toBeTruthy()
    expect(document.getElementById(panelId ?? '')).toContainElement(
      screen.getByText('Body content'),
    )

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).not.toHaveAttribute('aria-controls')

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveAttribute('aria-controls', panelId)
    expect(document.getElementById(panelId ?? '')).toContainElement(
      screen.getByText('Body content'),
    )
  })

  it('syncs autoOpen changes while uncontrolled', () => {
    const { rerender } = render(
      <CollapsibleSection title="Asset types" defaultOpen={false} autoOpen={false}>
        <p>Body content</p>
      </CollapsibleSection>,
    )
    const button = screen.getByRole('button', { name: /Asset types/ })
    expect(button).toHaveAttribute('aria-expanded', 'false')

    rerender(
      <CollapsibleSection title="Asset types" defaultOpen={false} autoOpen>
        <p>Body content</p>
      </CollapsibleSection>,
    )
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Body content')).toBeInTheDocument()

    rerender(
      <CollapsibleSection title="Asset types" defaultOpen={false} autoOpen={false}>
        <p>Body content</p>
      </CollapsibleSection>,
    )
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Body content')).not.toBeInTheDocument()
  })
})
