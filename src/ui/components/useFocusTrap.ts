import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { isTopModalLayer, registerModalLayer, subscribeModalStack } from './modalStack'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
}

export function useFocusTrap(
  active: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onEscape?: () => void,
): boolean {
  const onEscapeRef = useRef(onEscape)
  const [layerId] = useState(() => Symbol('modal-layer'))
  const [isTopLayer, setIsTopLayer] = useState(false)
  const isTop = active && isTopLayer

  useEffect(() => {
    onEscapeRef.current = onEscape
  })

  const focusedOpenRef = useRef(false)
  const previouslyFocusedRef = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    if (!active) return
    const activeElement = document.activeElement
    previouslyFocusedRef.current =
      activeElement instanceof HTMLElement && activeElement !== document.body ? activeElement : null
  }, [active])

  useEffect(() => {
    if (!active) {
      focusedOpenRef.current = false
      return
    }
    return () => {
      focusedOpenRef.current = false
      const previouslyFocused = previouslyFocusedRef.current
      previouslyFocusedRef.current = null
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [active])

  useLayoutEffect(() => {
    if (!active) return
    const syncTop = () => setIsTopLayer(isTopModalLayer(layerId))
    const unsubscribe = subscribeModalStack(syncTop)
    const unregister = registerModalLayer(layerId)
    syncTop()
    return () => {
      unsubscribe()
      unregister()
    }
  }, [active, layerId])

  useEffect(() => {
    if (!active || !isTop || focusedOpenRef.current) return
    focusedOpenRef.current = true
    const panel = panelRef.current
    if (!panel) return
    const focusable = getFocusableElements(panel)
    ;(focusable[0] ?? panel).focus()
  }, [active, isTop, panelRef])

  useEffect(() => {
    if (!active || !isTop) return
    const onKeyDown = (event: KeyboardEvent) => {
      const panel = panelRef.current
      if (event.key === 'Escape') {
        onEscapeRef.current?.()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const focusable = getFocusableElements(panel)
      if (focusable.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      const target = event.target
      const inside = target instanceof Node && panel.contains(target)
      if (!inside || target === panel) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
        return
      }
      if (event.shiftKey && target === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && target === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [active, isTop, panelRef])

  return isTop
}
