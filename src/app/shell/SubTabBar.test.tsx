import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import type { SubTabDef, TabDef } from '@/navigation/types'
import { SubTabBar } from './SubTabBar'

const EmptyPage = () => null

function tab(subtabs: readonly SubTabDef[]): TabDef {
  return {
    id: 'journal',
    labelKey: 'nav.journal',
    path: '/journal',
    icon: EmptyPage,
    subtabs,
  }
}

function renderBar(definition: TabDef, path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SubTabBar tab={definition} />
    </MemoryRouter>,
    { wrapper: I18nProvider },
  )
}

const overview: SubTabDef = {
  id: 'overview',
  labelKey: 'nav.overview',
  path: '/journal/overview',
  element: EmptyPage,
}

const stats: SubTabDef = {
  id: 'stats',
  labelKey: 'nav.stats',
  path: '/journal/stats',
  element: EmptyPage,
}

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  } as DOMRect
}

describe('SubTabBar', () => {
  it('renders nothing for a tab with a single subtab', () => {
    const { container } = renderBar(tab([overview]), '/journal/overview')

    expect(container).toBeEmptyDOMElement()
  })

  it('renders the subtabs when a tab has more than one', () => {
    renderBar(tab([overview, stats]), '/journal/overview')

    expect(screen.getByRole('navigation', { name: 'Journal sections' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Stats' })).toBeInTheDocument()
  })

  it('does not call scrollIntoView when the active subtab is already visible', () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this.tagName === 'NAV') return rect(0, 0, 320, 48)
        if (this.getAttribute('data-active') === 'true') return rect(24, 0, 80, 32)
        return rect(0, 0, 0, 0)
      })
    try {
      renderBar(tab([overview, stats]), '/journal/overview')

      expect(scrollIntoView).not.toHaveBeenCalled()
      expect(screen.getByRole('navigation').scrollLeft).toBe(0)
    } finally {
      rectSpy.mockRestore()
      scrollIntoView.mockRestore()
    }
  })

  it('reveals an off-screen active subtab with scrollLeft', () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this.tagName === 'NAV') return rect(0, 0, 200, 48)
        if (this.getAttribute('data-active') === 'true') return rect(220, 0, 80, 32)
        return rect(0, 0, 0, 0)
      })
    try {
      renderBar(tab([overview, stats]), '/journal/stats')

      expect(scrollIntoView).not.toHaveBeenCalled()
      expect(screen.getByRole('navigation').scrollLeft).toBe(160)
    } finally {
      rectSpy.mockRestore()
      scrollIntoView.mockRestore()
    }
  })
})
