import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Markdown } from './Markdown'

describe('Markdown', () => {
  it('renders fenced code blocks left-to-right inside rtl layouts', () => {
    render(<Markdown>{'```\nrequiredMargin = positionNotional / leverage\n```'}</Markdown>)

    const pre = screen.getByText(/requiredMargin/).closest('pre')
    expect(pre).toHaveAttribute('dir', 'ltr')
  })

  it('renders inline code left-to-right too', () => {
    render(<Markdown>{'Set `dir="ltr"` on the block.'}</Markdown>)

    expect(screen.getByText('dir="ltr"')).toHaveAttribute('dir', 'ltr')
  })
})

describe('Markdown structure', () => {
  it('styles fenced code once inside an overflow wrapper', () => {
    render(<Markdown>{'```\nconst value = 1\n```'}</Markdown>)

    const pre = screen.getByText(/const value = 1/).closest('pre')
    expect(pre).not.toBeNull()
    const wrapper = pre?.parentElement
    expect(wrapper).toHaveClass('overflow-x-auto')
    expect(wrapper).toHaveAttribute('dir', 'ltr')
    const code = pre?.querySelector('code')
    expect(code).not.toBeNull()
    expect(code).not.toHaveClass('border')
    expect(wrapper?.querySelectorAll('code')).toHaveLength(1)
  })

  it('drops the duplicate leading document title', () => {
    render(<Markdown>{'# Alerts\n\n## What it is for\n\nBody text'}</Markdown>)

    expect(screen.queryByRole('heading', { level: 1, name: 'Alerts' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'What it is for' })).toBeInTheDocument()
  })

  it('renders tables inside an overflow wrapper with header and cell mapping', () => {
    render(<Markdown>{'| Situation | Freshness |\n| --- | --- |\n| List | 5 minutes |'}</Markdown>)

    const table = screen.getByRole('table')
    expect(table.parentElement).toHaveClass('overflow-x-auto')
    expect(screen.getByRole('columnheader', { name: 'Situation' })).toHaveClass('type-label')
    expect(screen.getByRole('cell', { name: '5 minutes' })).toBeInTheDocument()
  })

  it('aligns numeric-only tables left-to-right inside RTL layouts', () => {
    render(
      <div dir="rtl">
        <Markdown>{'| Amount | Fee |\n| --- | --- |\n| 100 | 2 |'}</Markdown>
      </div>,
    )

    expect(screen.getByRole('table')).toHaveAttribute('dir', 'ltr')
  })
})
