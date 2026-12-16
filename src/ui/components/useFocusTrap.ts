import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react'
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
  const isTop = useSyncExternalStore(
    subscribeModalStack,
    () => active && isTopModalLayer(layerId),
    () => true,
  )

  useEffect(() => {
    onEscapeRef.current = onEscape
  })

  useLayoutEffect(() => {
    if (!active) return
    return registerModalLayer(layerId)
  }, [active, layerId])

  useEffect(() => {
    if (!active) return
    const panel = panelRef.current
    const previouslyFocused =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null

    if (panel) {
      const focusable = getFocusableElements(panel)
      ;(focusable[0] ?? panel).focus()
    }

    return () => {
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [active, panelRef])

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
