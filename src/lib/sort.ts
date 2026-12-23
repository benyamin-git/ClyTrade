export type SortDirection = 'asc' | 'desc'

const textCollator = new Intl.Collator()

export function compareText(a: string, b: string): number {
  return textCollator.compare(a, b)
}

export function compareNumber(a: number, b: number): number {
  return a - b
}

export function compareNullable<T>(
  a: T | null,
  b: T | null,
  direction: SortDirection,
  compare: (left: T, right: T) => number,
): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
  const result = compare(a, b)
  return direction === 'asc' ? result : -result
}
