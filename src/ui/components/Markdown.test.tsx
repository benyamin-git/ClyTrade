import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { Markdown } from './Markdown'

describe('Markdown', () => {
  it('renders inline math through KaTeX left-to-right inside rtl layouts', () => {
    const { container } = render(
      <div dir="rtl">
        <Markdown>{'Risk is $R = \\frac{a}{b}$ today.'}</Markdown>
      </div>,
    )

    const math = container.querySelector('.katex')
    expect(math).not.toBeNull()
    expect(math).toHaveAttribute('dir', 'ltr')
    expect(container.querySelector('.katex-mathml')).not.toBeNull()
  })

  it('renders display math left-to-right as a focusable scroll region in rtl layouts', () => {
    const { container } = render(
      <div dir="rtl">
        <Markdown>{'$$\nnetPnl = grossPnl - fees\n$$'}</Markdown>
      </div>,
    )

    const display = container.querySelector('.katex-display')
    expect(display).not.toBeNull()
    expect(display).toHaveAttribute('dir', 'ltr')
    expect(display).toHaveAttribute('tabindex', '0')
    expect(display).toHaveClass('overflow-x-auto')
    expect(container.querySelector('.katex-mathml')).not.toBeNull()
  })

  it('keeps base font size when display math fits', () => {
    const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    const scrollWidth = vi
      .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        const scale = this.style.fontSize ? Number.parseFloat(this.style.fontSize) : 1
        return 200 * scale
      })
    try {
      const { container } = render(<Markdown>{'$$\nnetPnl = grossPnl - fees\n$$'}</Markdown>)
      const display = container.querySelector<HTMLElement>('.katex-display')
      expect(display?.style.fontSize).toBe('')
    } finally {
      clientWidth.mockRestore()
      scrollWidth.mockRestore()
    }
  })

  it('fits overflowing display math above the readable minimum scale', () => {
    const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(480)
    const scrollWidth = vi
      .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        const scale = this.style.fontSize ? Number.parseFloat(this.style.fontSize) : 1
        return 600 * scale
      })
    try {
      const { container } = render(<Markdown>{'$$\nnetPnl = grossPnl - fees\n$$'}</Markdown>)
      const display = container.querySelector<HTMLElement>('.katex-display')
      expect(Number.parseFloat(display?.style.fontSize ?? '')).toBeCloseTo(0.792, 5)
    } finally {
      clientWidth.mockRestore()
      scrollWidth.mockRestore()
    }
  })

  it('stops shrinking display math at the readable minimum and scrolls the overflow', () => {
    const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    const scrollWidth = vi
      .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        const scale = this.style.fontSize ? Number.parseFloat(this.style.fontSize) : 1
        return 600 * scale
      })
    try {
      const { container } = render(<Markdown>{'$$\nnetPnl = grossPnl - fees\n$$'}</Markdown>)
      const display = container.querySelector<HTMLElement>('.katex-display')
      expect(display?.style.fontSize).toBe('0.75em')
    } finally {
      clientWidth.mockRestore()
      scrollWidth.mockRestore()
    }
  })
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

describe('Markdown links', () => {
  it('navigates root-relative links in the same tab through the router', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/documentation/calculations']}>
        <Routes>
          <Route
            path="/documentation/calculations"
            element={<Markdown>{'See [Journal](/documentation/journal).'}</Markdown>}
          />
          <Route path="/documentation/journal" element={<div>Journal guide</div>} />
        </Routes>
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'Journal' })
    expect(link).toHaveAttribute('href', '/documentation/journal')
    expect(link).not.toHaveAttribute('target')
    await user.click(link)
    expect(screen.getByText('Journal guide')).toBeInTheDocument()
  })

  it('opens external links in a new tab safely', () => {
    render(
      <MemoryRouter>
        <Markdown>{'[Binance](https://www.binance.com)'}</Markdown>
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'Binance' })
    expect(link).toHaveAttribute('href', 'https://www.binance.com')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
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
