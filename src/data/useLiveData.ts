import { useCallback, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'

export type LiveData<T> =
  | { status: 'loading'; data: null; retry: () => void }
  | { status: 'error'; data: null; retry: () => void }
  | { status: 'ready'; data: T; retry: () => void }

export function useLiveData<T>(load: () => Promise<T>): LiveData<T> {
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const result = useLiveQuery(async () => {
    try {
      const data = await load()
      return { ok: true as const, data }
    } catch {
      return { ok: false as const }
    }
  }, [attempt])

  if (result === undefined) return { status: 'loading', data: null, retry }
  if (!result.ok) return { status: 'error', data: null, retry }
  return { status: 'ready', data: result.data, retry }
}
