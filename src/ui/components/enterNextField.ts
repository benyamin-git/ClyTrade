import type { KeyboardEvent } from 'react'

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'password', 'tel', 'url', 'email', 'number'])

function isTextFieldInput(input: HTMLInputElement): boolean {
  return !input.disabled && !input.readOnly && TEXT_INPUT_TYPES.has(input.type)
}

export function focusNextFieldOnEnter(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
  const target = event.target
  if (!(target instanceof HTMLInputElement) || !isTextFieldInput(target)) return
  const fields = Array.from(event.currentTarget.querySelectorAll('input')).filter(isTextFieldInput)
  const next = fields[fields.indexOf(target) + 1]
  if (!next) return
  event.preventDefault()
  next.focus()
}
