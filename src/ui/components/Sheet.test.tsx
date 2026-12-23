import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { Sheet } from './Sheet'

beforeEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0))
  window.history.replaceState(null, '', '#/journal/overview')
})

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open sheet
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Trade details"
        footer={<button type="button">Save trade</button>}
      >
        <button type="button">Inside action</button>
      </Sheet>
    </>
  )
}

describe('Sheet', () => {
  it('renders a labelled modal dialog', () => {
    render(
      <Sheet open onClose={() => {}} title="Trade details">
        <p>Body</p>
      </Sheet>,
      { wrapper: I18nProvider },
    )

    const dialog = screen.getByRole('dialog', { name: 'Trade details' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('moves focus to the first control and traps tab focus', async () => {
    const user = userEvent.setup()
    render(
      <Sheet
        open
        onClose={() => {}}
        title="Trade details"
        footer={<button type="button">Save trade</button>}
      >
        <button type="button">Inside action</button>
      </Sheet>,
      { wrapper: I18nProvider },
    )

    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()

    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Save trade' })).toHaveFocus()

    await user.tab()
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('keeps focus inside the dialog when tabbing past the last control', async () => {
    const user = userEvent.setup()
    render(
      <Sheet
        open
        onClose={() => {}}
        title="Trade details"
        footer={<button type="button">Save trade</button>}
      >
        <button type="button">Inside action</button>
      </Sheet>,
      { wrapper: I18nProvider },
    )

    screen.getByRole('button', { name: 'Save trade' }).focus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('restores focus to the opener when closed', async () => {
    const user = userEvent.setup()
    render(<Harness />, { wrapper: I18nProvider })

    const opener = screen.getByRole('button', { name: 'Open sheet' })
    await user.click(opener)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('locks background scrolling while open and releases it on close', () => {
    const { rerender } = render(
      <Sheet open onClose={() => {}} title="Trade details">
        <p>Body</p>
      </Sheet>,
      { wrapper: I18nProvider },
    )

    expect(document.body.style.overflow).toBe('hidden')

    rerender(
      <Sheet open={false} onClose={() => {}} title="Trade details">
        <p>Body</p>
      </Sheet>,
    )
    expect(document.body.style.overflow).toBe('')
  })

  it('marks the app root inert while open', () => {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)
    const { rerender, unmount } = render(
      <Sheet open onClose={() => {}} title="Trade details">
        <p>Body</p>
      </Sheet>,
      { container: root, wrapper: I18nProvider },
    )

    expect(root).toHaveAttribute('inert')

    rerender(
      <Sheet open={false} onClose={() => {}} title="Trade details">
        <p>Body</p>
      </Sheet>,
    )
    expect(root).not.toHaveAttribute('inert')

    unmount()
    root.remove()
  })

  it('focuses the dialog only after it is no longer inert', () => {
    const originalFocus = HTMLElement.prototype.focus
    const spy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.closest('[inert]')) return
      originalFocus.call(this)
    })
    try {
      render(
        <Sheet open onClose={() => {}} title="Trade details">
          <button type="button">Inside action</button>
        </Sheet>,
        { wrapper: I18nProvider },
      )
      expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    } finally {
      spy.mockRestore()
    }
  })

  it('calls onClose when the backdrop is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <Sheet open onClose={onClose} title="Trade details">
        <p>Body</p>
      </Sheet>,
      { wrapper: I18nProvider },
    )

    await user.click(screen.getByRole('button', { name: 'Close dialog' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on browser back without changing the route', async () => {
    window.history.replaceState(null, '', '#/journal/overview')
    render(<Harness />, { wrapper: I18nProvider })

    await userEvent.click(screen.getByRole('button', { name: 'Open sheet' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    act(() => {
      window.history.back()
    })

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(window.location.hash).toBe('#/journal/overview')
  })

  it('pops the history guard when closed with Escape', async () => {
    window.history.replaceState(null, '', '#/journal/overview')
    const baseline = window.history.state
    render(<Harness />, { wrapper: I18nProvider })

    await userEvent.click(screen.getByRole('button', { name: 'Open sheet' }))
    expect(window.history.state).not.toEqual(baseline)

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(window.history.state).toEqual(baseline))
    expect(window.location.hash).toBe('#/journal/overview')
  })

  it('treats a stale guard state restored after reload as unguarded', async () => {
    window.history.replaceState({ __clytradeModalGuard: true }, '', '#/journal/overview')
    render(<Harness />, { wrapper: I18nProvider })

    await userEvent.click(screen.getByRole('button', { name: 'Open sheet' }))
    const state = window.history.state as Record<string, unknown>
    expect(state.__clytradeModalGuard).toBe(true)
    expect(typeof state.__clytradeModalGuardToken).toBe('string')
    expect(typeof state.__clytradeModalGuardId).toBe('string')
    expect(state).not.toEqual({ __clytradeModalGuard: true })

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(window.history.state).toEqual({ __clytradeModalGuard: true }))
    expect(window.location.hash).toBe('#/journal/overview')
  })
})

describe('Sheet modal stack', () => {
  function StackedSheets() {
    const [first, setFirst] = useState(false)
    const [second, setSecond] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setFirst(true)}>
          Open first
        </button>
        <Sheet open={first} onClose={() => setFirst(false)} title="First sheet">
          <button type="button" onClick={() => setSecond(true)}>
            Open second
          </button>
        </Sheet>
        <Sheet open={second} onClose={() => setSecond(false)} title="Second sheet">
          <button type="button">Second action</button>
        </Sheet>
      </>
    )
  }

  it('keeps lower sheets inert and closes only the top sheet with Escape', async () => {
    const user = userEvent.setup()
    render(<StackedSheets />, { wrapper: I18nProvider })

    await user.click(screen.getByRole('button', { name: 'Open first' }))
    const first = screen.getByRole('dialog', { name: 'First sheet' })
    expect(first).not.toHaveAttribute('inert')

    await user.click(screen.getByRole('button', { name: 'Open second' }))
    const second = screen.getByRole('dialog', { name: 'Second sheet' })
    expect(first).toHaveAttribute('inert')
    expect(first).toHaveAttribute('aria-hidden', 'true')
    expect(second).not.toHaveAttribute('inert')

    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Second action' })).toHaveFocus()
    await user.tab()
    expect(second.contains(document.activeElement)).toBe(true)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Second sheet' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'First sheet' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open second' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'First sheet' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open first' })).toHaveFocus()
  })

  it('closes only the top sheet on browser back and keeps the lower one guarded', async () => {
    window.history.replaceState(null, '', '#/journal/overview')
    render(<StackedSheets />, { wrapper: I18nProvider })

    await userEvent.click(screen.getByRole('button', { name: 'Open first' }))
    await userEvent.click(screen.getByRole('button', { name: 'Open second' }))
    expect(screen.getByRole('dialog', { name: 'Second sheet' })).toBeInTheDocument()

    act(() => {
      window.history.back()
    })
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Second sheet' })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('dialog', { name: 'First sheet' })).toBeInTheDocument()

    act(() => {
      window.history.back()
    })
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'First sheet' })).not.toBeInTheDocument(),
    )
  })
})
