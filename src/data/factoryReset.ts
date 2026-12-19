import { db } from './db'
import { getDataGeneration, setDataGeneration } from './coordinator'

export interface FactoryResetResult {
  nativeResetFailed: boolean
}

export interface FactoryResetEnvironment {
  resetAppearance(): void
  resetLanguage(): void
  resetOnboarding(): void
  resetSampleNotice?: () => void
  resetCalculatorInputs?: () => void
  resetNativeBackground(): Promise<void>
}

export async function factoryReset(env: FactoryResetEnvironment): Promise<FactoryResetResult> {
  await db.transaction(
    'rw',
    [
      db.trades,
      db.assets,
      db.settings,
      db.priceCache,
      db.marketSymbols,
      db.priceAlerts,
      db.alertEvents,
      db.alertDedupe,
    ],
    async () => {
      const previousGeneration = await getDataGeneration()
      await db.trades.clear()
      await db.assets.clear()
      await db.settings.clear()
      await db.priceCache.clear()
      await db.marketSymbols.clear()
      await db.priceAlerts.clear()
      await db.alertEvents.clear()
      await db.alertDedupe.clear()
      await setDataGeneration(previousGeneration + 1)
    },
  )
  env.resetAppearance()
  env.resetLanguage()
  env.resetSampleNotice?.()
  env.resetCalculatorInputs?.()
  env.resetOnboarding()
  let nativeResetFailed = false
  try {
    await env.resetNativeBackground()
  } catch {
    nativeResetFailed = true
  }
  return { nativeResetFailed }
}
