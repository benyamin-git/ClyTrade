/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { completeOnboarding, isOnboardingComplete, subscribeOnboardingState } from './state'

export type OnboardingMode = 'first-run' | 'reopen'

export interface OnboardingContextValue {
  mode: OnboardingMode | null
  active: boolean
  reopen: () => void
  finish: () => void
  skip: () => void
}

const noop = () => undefined

const OnboardingContext = createContext<OnboardingContextValue>({
  mode: null,
  active: false,
  reopen: noop,
  finish: noop,
  skip: noop,
})

export interface OnboardingProviderProps {
  children: ReactNode
  onFirstRunComplete?: () => void
}

export function OnboardingProvider({ children, onFirstRunComplete }: OnboardingProviderProps) {
  const complete = useSyncExternalStore(subscribeOnboardingState, isOnboardingComplete, () => false)
  const [reopenOpen, setReopenOpen] = useState(false)
  const mode: OnboardingMode | null = !complete ? 'first-run' : reopenOpen ? 'reopen' : null

  const finish = useCallback(() => {
    if (!complete) {
      completeOnboarding()
      onFirstRunComplete?.()
    }
    setReopenOpen(false)
  }, [complete, onFirstRunComplete])

  const skip = finish
  const reopen = useCallback(() => setReopenOpen(true), [])
  const value = useMemo<OnboardingContextValue>(
    () => ({ mode, active: mode !== null, reopen, finish, skip }),
    [mode, reopen, finish, skip],
  )

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>
}

export function useOnboarding(): OnboardingContextValue {
  return useContext(OnboardingContext)
}
