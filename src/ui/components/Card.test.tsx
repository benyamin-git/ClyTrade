import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Card } from './Card'

describe('Card', () => {
  it('wraps long titles instead of truncating them', () => {
    render(
      <Card title="Alert notifications (while app is open)">
        <p>Body</p>
      </Card>,
    )

    const heading = screen.getByRole('heading', { name: 'Alert notifications (while app is open)' })
    expect(heading).not.toHaveClass('truncate')
    expect(heading).toHaveClass('break-words')
  })
})
