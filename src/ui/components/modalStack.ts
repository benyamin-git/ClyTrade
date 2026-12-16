const layers: symbol[] = []
const listeners = new Set<() => void>()

let backgroundCount = 0
let previousBodyOverflow = ''

function emit(): void {
  for (const listener of listeners) listener()
}

export function subscribeModalStack(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function isTopModalLayer(id: symbol): boolean {
  return layers[layers.length - 1] === id
}

export function topModalLayer(): symbol | null {
  return layers[layers.length - 1] ?? null
}

export function registerModalLayer(id: symbol): () => void {
  layers.push(id)
  backgroundCount += 1
  if (backgroundCount === 1 && typeof document !== 'undefined') {
    previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.getElementById('root')?.setAttribute('inert', '')
  }
  emit()

  let active = true
  return () => {
    if (!active) return
    active = false
    const index = layers.indexOf(id)
    if (index >= 0) layers.splice(index, 1)
    backgroundCount = Math.max(0, backgroundCount - 1)
    if (backgroundCount === 0 && typeof document !== 'undefined') {
      document.body.style.overflow = previousBodyOverflow
      document.getElementById('root')?.removeAttribute('inert')
    }
    emit()
  }
}
