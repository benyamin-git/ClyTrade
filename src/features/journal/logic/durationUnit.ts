export const DAYS_MS = 86_400_000

export function msToDays(ms: number): number {
  return ms / DAYS_MS
}

export function daysToMs(days: number): number {
  return days * DAYS_MS
}
