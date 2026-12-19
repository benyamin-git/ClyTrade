import { useSyncExternalStore } from 'react'
import { getDatabaseBlockState, subscribeDatabaseBlockState } from '@/data/dbBlock'

export function useDatabaseBlockState() {
  return useSyncExternalStore(subscribeDatabaseBlockState, getDatabaseBlockState, () => null)
}
