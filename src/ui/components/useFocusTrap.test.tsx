import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { useFocusTrap } from './useFocusTrap'

function Trap({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  children?: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(true, ref, onClose)
  return (
    <div ref={ref} tabIndex={-1} aria-label={label}>
      <button type="button">Action {label}</button>
      {children}
    </div>
  )
}

function Harness() {
  const [nested, setNested] = useState(false)
  return (
    <div>
      <Trap label="First" onClose={() => {}}>
        <button type="button" disabled={nested} onClick={() => setNested(true)}>
          Open nested
        </button>
        {nested ? (
          <Trap label="Nested" onClose={() => setNested(false)}>
            <button type="button">Nested action</button>
          </Trap>
        ) : null}
      </Trap>
    </div>
  )
}

describe('useFocusTrap modal stack', () => {
  it('handles Escape only for the top layer and restores focus when it closes', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Open nested' }))
    expect(screen.getByRole('button', { name: 'Action Nested' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: 'Action Nested' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open nested' })).toHaveFocus()
  })

  it('keeps tab focus inside the top layer', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Open nested' }))
    await user.tab()
    expect(screen.getByRole('button', { name: 'Nested action' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Action Nested' })).toHaveFocus()
  })
})
