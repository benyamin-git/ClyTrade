import { getIntlContext } from './intl'

export type TimeRange = '7d' | '30d' | '90d' | 'ytd' | 'all'

export const TIME_RANGES: readonly TimeRange[] = ['7d', '30d', '90d', 'ytd', 'all']

export function startOfDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

export function endOfDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(23, 59, 59, 999)
  return copy
}

export function rangeStart(range: TimeRange, now = new Date()): Date | null {
  switch (range) {
    case '7d':
      return startOfDay(addDays(now, -6))
    case '30d':
      return startOfDay(addDays(now, -29))
    case '90d':
      return startOfDay(addDays(now, -89))
    case 'ytd':
      return new Date(now.getFullYear(), 0, 1)
    case 'all':
      return null
  }
}

export function rangeEnd(range: TimeRange, now = new Date()): Date | null {
  switch (range) {
    case '7d':
    case '30d':
    case '90d':
    case 'ytd':
      return endOfDay(now)
    case 'all':
      return null
  }
}

export function isWithinRange(timestamp: number, range: TimeRange, now = new Date()): boolean {
  const start = rangeStart(range, now)
  const end = rangeEnd(range, now)
  if (start !== null && timestamp < start.getTime()) return false
  if (end !== null && timestamp > end.getTime()) return false
  return true
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>()

export function resetDateFormatterCache(): void {
  dateFormatters.clear()
}

export function formatDate(timestamp: number | Date): string {
  const date = typeof timestamp === 'number' ? new Date(timestamp) : timestamp
  if (Number.isNaN(date.getTime())) return '—'
  const { locale, calendar } = getIntlContext()
  const key = `${locale}|${calendar ?? ''}`
  let formatter = dateFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', calendar })
    dateFormatters.set(key, formatter)
  }
  return formatter.format(date)
}

export function formatChartDate(timestamp: number | Date): string {
  return `\u2068${formatDate(timestamp)}\u2069`
}

export function toDateTimeAttr(timestamp: number): string | undefined {
  const date = new Date(timestamp)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export function formatTime(timestamp: number | Date): string {
  const date = typeof timestamp === 'number' ? new Date(timestamp) : timestamp
  if (Number.isNaN(date.getTime())) return '—'
  const { locale, calendar } = getIntlContext()
  const key = `${locale}|${calendar ?? ''}|time`
  let formatter = dateFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { timeStyle: 'short', calendar })
    dateFormatters.set(key, formatter)
  }
  return formatter.format(date)
}

export function formatDateTime(timestamp: number | Date): string {
  const date = typeof timestamp === 'number' ? new Date(timestamp) : timestamp
  if (Number.isNaN(date.getTime())) return '—'
  const { locale, calendar } = getIntlContext()
  const key = `${locale}|${calendar ?? ''}|datetime`
  let formatter = dateFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      calendar,
    })
    dateFormatters.set(key, formatter)
  }
  return formatter.format(date)
}

export function toDateInputValue(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function fromDateInputValue(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return null
  return toDateInputValue(date) === value ? date : null
}

export function mergeDateInputWithTime(
  value: string,
  originalTimestamp: number | null,
): number | null {
  const date = fromDateInputValue(value)
  if (!date) return null
  if (originalTimestamp === null || !Number.isFinite(originalTimestamp)) {
    return date.getTime()
  }
  const original = new Date(originalTimestamp)
  if (Number.isNaN(original.getTime())) return date.getTime()
  date.setHours(
    original.getHours(),
    original.getMinutes(),
    original.getSeconds(),
    original.getMilliseconds(),
  )
  return date.getTime()
}
