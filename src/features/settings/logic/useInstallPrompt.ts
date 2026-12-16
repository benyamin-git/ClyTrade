import { useCallback, useSyncExternalStore, useState } from 'react'
import { isIos, isStandalone } from '@/lib/platform'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface InstallPromptState {
  canInstall: boolean
  installed: boolean
  isIos: boolean
  promptInstall: () => Promise<void>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let installedFlag = false
let listenerInstalled = false
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function handleBeforeInstall(event: Event): void {
  event.preventDefault()
  deferredPrompt = event as BeforeInstallPromptEvent
  emit()
}

function handleInstalled(): void {
  deferredPrompt = null
  installedFlag = true
  emit()
}

export function initInstallPromptCapture(): void {
  if (typeof window === 'undefined' || listenerInstalled) return
  listenerInstalled = true
  installedFlag = isStandalone()
  window.addEventListener('beforeinstallprompt', handleBeforeInstall)
  window.addEventListener('appinstalled', handleInstalled)
}

initInstallPromptCapture()

export function resetInstallPromptCaptureForTests(): void {
  deferredPrompt = null
  installedFlag = false
  emit()
}

export function useInstallPrompt(): InstallPromptState {
  const canInstall = useSyncExternalStore(
    subscribe,
    () => deferredPrompt !== null,
    () => false,
  )
  const installed = useSyncExternalStore(
    subscribe,
    () => installedFlag || isStandalone(),
    () => false,
  )
  const [isIosDevice] = useState(() => isIos())

  const promptInstall = useCallback(async () => {
    const event = deferredPrompt
    if (!event) return
    try {
      await event.prompt()
      await event.userChoice
    } catch {
      deferredPrompt = null
    } finally {
      if (deferredPrompt === event) deferredPrompt = null
      emit()
    }
  }, [])

  return { canInstall, installed, isIos: isIosDevice, promptInstall }
}
