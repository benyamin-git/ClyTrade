import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Field } from './Field'
import { subscribeModalStack, topModalLayer } from './modalStack'

export interface SelectOption<T extends string> {
  value: T
  label: string
}

export interface SelectFieldProps<T extends string> {
  label: string
  value: T
  options: readonly SelectOption<T>[]
  onChange: (value: T) => void
  hint?: string
  disabled?: boolean
  className?: string
}

interface MenuPlacement {
  left: number
  width: number
  maxHeight: number
  top?: number
  bottom?: number
}

function computePlacement(trigger: HTMLElement): MenuPlacement {
  const rect = trigger.getBoundingClientRect()
  const margin = 8
  const gap = 4
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const width = Math.min(
    Math.max(rect.width, Math.min(176, viewportWidth - margin * 2)),
    viewportWidth - margin * 2,
  )
  const left = Math.min(
    Math.max(rect.left, margin),
    Math.max(margin, viewportWidth - margin - width),
  )
  const below = viewportHeight - rect.bottom - gap - margin
  const above = rect.top - gap - margin
  const openAbove = below < 180 && above > below
  return {
    left,
    width,
    maxHeight: Math.max(96, Math.min(320, openAbove ? above : below)),
    ...(openAbove ? { bottom: viewportHeight - rect.top + gap } : { top: rect.bottom + gap }),
  }
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
  disabled,
  className,
}: SelectFieldProps<T>) {
  const id = useId()
  const listboxId = `${id}-listbox`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listboxRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [placement, setPlacement] = useState<MenuPlacement | null>(null)
  const typeaheadRef = useRef({ query: '', at: 0 })
  const selectedIndex = options.findIndex((option) => option.value === value)
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined
  const activeOption =
    open && activeIndex >= 0 && activeIndex < options.length ? options[activeIndex] : undefined

  useLayoutEffect(() => {
    if (!open) return
    const trigger = triggerRef.current
    if (!trigger) return
    const update = () => setPlacement(computePlacement(trigger))
    update()
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && listboxRef.current?.contains(event.target)) return
      update()
    }
    window.addEventListener('resize', update)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (triggerRef.current?.contains(target) || listboxRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    const layer = topModalLayer()
    return subscribeModalStack(() => {
      if (topModalLayer() !== layer) setOpen(false)
    })
  }, [open])

  useEffect(() => {
    if (!open || !activeOption) return
    const element = document.getElementById(`${id}-option-${activeIndex}`)
    element?.scrollIntoView?.({ block: 'nearest' })
  }, [activeIndex, activeOption, id, open])

  function openMenu() {
    if (disabled || options.length === 0) return
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }

  function choose(option: SelectOption<T>) {
    onChange(option.value)
    setOpen(false)
  }

  function handleTypeahead(event: KeyboardEvent<HTMLButtonElement>): boolean {
    if (event.key.length !== 1 || event.key === ' ') return false
    if (event.ctrlKey || event.metaKey || event.altKey) return false
    const count = options.length
    if (count === 0) return false

    const char = event.key.toLocaleLowerCase()
    const now = Date.now()
    const previous = typeaheadRef.current
    const active = now - previous.at <= 500
    const previousQuery = active ? previous.query : ''
    const repeats = previousQuery.length > 0 && [...previousQuery].every((entry) => entry === char)
    const query = repeats ? char : previousQuery + char
    typeaheadRef.current = { query, at: now }

    const current = open ? activeIndex : selectedIndex
    const start = repeats ? (current >= 0 ? current + 1 : 0) : current >= 0 ? current : 0
    const normalizedStart = ((start % count) + count) % count
    let match = -1
    for (let offset = 0; offset < count; offset += 1) {
      const index = (normalizedStart + offset) % count
      const option = options[index]
      if (option?.label.toLocaleLowerCase().startsWith(query)) {
        match = index
        break
      }
    }
    if (match < 0) return false

    event.preventDefault()
    setActiveIndex(match)
    if (!open) setOpen(true)
    return true
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return
    const isTypeaheadKey =
      event.key.length === 1 &&
      event.key !== ' ' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    if (!isTypeaheadKey) typeaheadRef.current = { query: '', at: 0 }
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        if (options.length === 0) return
        setActiveIndex(
          selectedIndex >= 0 ? selectedIndex : event.key === 'ArrowDown' ? 0 : options.length - 1,
        )
        setOpen(true)
        return
      }
      if (isTypeaheadKey) handleTypeahead(event)
      return
    }
    const count = options.length
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (count > 0) setActiveIndex((activeIndex + 1) % count)
        break
      case 'ArrowUp':
        event.preventDefault()
        if (count > 0) setActiveIndex((activeIndex - 1 + count) % count)
        break
      case 'Home':
        event.preventDefault()
        setActiveIndex(0)
        break
      case 'End':
        event.preventDefault()
        if (count > 0) setActiveIndex(count - 1)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (activeOption) choose(activeOption)
        else setOpen(false)
        break
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        break
      case 'Tab':
        setOpen(false)
        break
      default:
        if (isTypeaheadKey) handleTypeahead(event)
        break
    }
  }

  return (
    <Field label={label} htmlFor={id} hint={hint} className={className}>
      {({ describedBy }) => (
        <>
          <button
            ref={triggerRef}
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-controls={open ? listboxId : undefined}
            aria-activedescendant={activeOption ? `${id}-option-${activeIndex}` : undefined}
            aria-describedby={describedBy}
            disabled={disabled}
            onClick={() => (open ? setOpen(false) : openMenu())}
            onKeyDown={handleTriggerKeyDown}
            className={cn(
              'flex h-control w-full items-center justify-between gap-2 rounded-app-xs border border-control-outline glass-field px-3 text-start text-sm transition-colors outline-none focus:border-primary focus:ring-2 focus:ring-primary/30',
              disabled && 'opacity-[0.38]',
            )}
          >
            <span className="min-w-0 flex-1 truncate">{selectedOption?.label ?? ''}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'size-4 shrink-0 text-on-surface-variant transition-transform',
                open && 'rotate-180',
              )}
            />
          </button>
          {open && placement
            ? createPortal(
                <div
                  ref={listboxRef}
                  style={{
                    left: placement.left,
                    top: placement.top,
                    bottom: placement.bottom,
                    width: placement.width,
                    maxHeight: placement.maxHeight,
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  className="glass-panel glass-menu fixed z-[60] overflow-y-auto overscroll-none rounded-app-md p-1"
                >
                  <ul
                    id={listboxId}
                    role="listbox"
                    aria-label={label}
                    className="flex flex-col gap-0.5"
                  >
                    {options.map((option, index) => {
                      const selected = option.value === value
                      return (
                        <li
                          key={option.value}
                          id={`${id}-option-${index}`}
                          role="option"
                          aria-selected={selected}
                          onPointerEnter={() => setActiveIndex(index)}
                          onClick={() => choose(option)}
                          className={cn(
                            'flex h-control w-full cursor-pointer items-center justify-between gap-3 rounded-app-xs px-3 text-start text-sm transition-colors',
                            selected
                              ? 'bg-primary font-medium text-on-primary'
                              : index === activeIndex
                                ? 'bg-[var(--app-glass-hover)] text-on-surface'
                                : 'text-on-surface hover:bg-[var(--app-glass-hover)]',
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate">{option.label}</span>
                          {selected ? (
                            <Check aria-hidden="true" className="size-4 shrink-0" />
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                </div>,
                document.body,
              )
            : null}
        </>
      )}
    </Field>
  )
}
