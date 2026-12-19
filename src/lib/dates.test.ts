import { describe, expect, it } from 'vitest'
import {
  addDays,
  formatChartDate,
  formatDate,
  formatDateTime,
  formatTime,
  fromDateInputValue,
  isWithinRange,
  mergeDateInputWithTime,
  rangeEnd,
  rangeStart,
  startOfDay,
  toDateInputValue,
  toDateTimeAttr,
} from './dates'
import { setIntlContext } from './intl'

const NOW = new Date(2026, 5, 15, 14, 30, 45, 123)

describe('formatDate', () => {
  it('formats gregorian dates with persian labels and latin digits', () => {
    setIntlContext({ locale: 'fa-IR-u-nu-latn', calendar: 'gregory' })
    expect(formatDate(new Date(2026, 8, 26))).toBe('26 سپتامبر 2026')
  })

  it('formats english dates', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatDate(new Date(2026, 8, 26))).toBe('Sep 26, 2026')
  })

  it('returns a placeholder for invalid dates', () => {
    expect(formatDate(new Date('nope'))).toBe('—')
  })
})

describe('formatChartDate', () => {
  it('wraps Persian date labels in bidi isolates for LTR charts', () => {
    setIntlContext({ locale: 'fa-IR-u-nu-latn', calendar: 'gregory' })
    const date = new Date(2026, 11, 1)
    expect(formatDate(date)).toBe('1 دسامبر 2026')
    expect(formatChartDate(date)).toBe('\u20681 دسامبر 2026\u2069')
  })

  it('wraps English date labels too', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatChartDate(new Date(2026, 8, 26))).toBe('\u2068Sep 26, 2026\u2069')
  })
})

describe('formatTime', () => {
  it('formats the time of day for the active locale', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatTime(new Date(2026, 5, 15, 14, 30))).toBe('2:30 PM')
  })

  it('returns a placeholder for invalid timestamps', () => {
    expect(formatTime(Number.NaN)).toBe('—')
  })
})

describe('formatDateTime', () => {
  it('includes both the localized date and time', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatDateTime(new Date(2026, 5, 15, 14, 30))).toBe('Jun 15, 2026, 2:30 PM')
  })

  it('returns a placeholder for invalid timestamps', () => {
    expect(formatDateTime(Number.NaN)).toBe('—')
  })
})

describe('toDateTimeAttr', () => {
  it('returns an ISO date for valid timestamps and undefined for out-of-range values', () => {
    expect(toDateTimeAttr(new Date(2026, 5, 15, 14, 30).getTime())).toBe(
      new Date(2026, 5, 15, 14, 30).toISOString(),
    )
    expect(toDateTimeAttr(1e20)).toBeUndefined()
    expect(toDateTimeAttr(Number.NaN)).toBeUndefined()
  })
})

describe('startOfDay', () => {
  it('clears the time without mutating the input', () => {
    const input = new Date(2026, 5, 15, 14, 30, 45, 123)
    const result = startOfDay(input)
    expect(result.getFullYear()).toBe(2026)
    expect(result.getMonth()).toBe(5)
    expect(result.getDate()).toBe(15)
    expect(result.getHours()).toBe(0)
    expect(result.getMinutes()).toBe(0)
    expect(result.getSeconds()).toBe(0)
    expect(result.getMilliseconds()).toBe(0)
    expect(input.getHours()).toBe(14)
  })
})

describe('addDays', () => {
  it.each([
    [new Date(2026, 5, 15), 7, new Date(2026, 5, 22)],
    [new Date(2026, 5, 15), -7, new Date(2026, 5, 8)],
    [new Date(2026, 5, 15), 0, new Date(2026, 5, 15)],
    [new Date(2026, 0, 31), 1, new Date(2026, 1, 1)],
    [new Date(2026, 11, 31), 1, new Date(2027, 0, 1)],
    [new Date(2024, 1, 28), 1, new Date(2024, 1, 29)],
  ])('shifts %s by %i days', (date: Date, days: number, expected: Date) => {
    expect(addDays(date, days).getTime()).toBe(expected.getTime())
  })
})

describe('rangeStart', () => {
  it.each([
    ['7d', new Date(2026, 5, 9)],
    ['30d', new Date(2026, 4, 17)],
    ['90d', new Date(2026, 2, 18)],
    ['ytd', new Date(2026, 0, 1)],
  ] as const)('starts %s at the beginning of its first day', (range, expected) => {
    expect(rangeStart(range, NOW)?.getTime()).toBe(expected.getTime())
  })

  it('returns null for all time', () => {
    expect(rangeStart('all', NOW)).toBeNull()
  })
})

describe('isWithinRange', () => {
  it('includes the start of the range', () => {
    const start = rangeStart('7d', NOW)?.getTime() ?? 0
    expect(isWithinRange(start, '7d', NOW)).toBe(true)
  })

  it('excludes timestamps before the range', () => {
    const start = rangeStart('7d', NOW)?.getTime() ?? 0
    expect(isWithinRange(start - 1, '7d', NOW)).toBe(false)
  })

  it('accepts every timestamp for all time', () => {
    expect(isWithinRange(0, 'all', NOW)).toBe(true)
    expect(isWithinRange(NOW.getTime(), 'all', NOW)).toBe(true)
  })

  it('excludes future days from fixed windows and ends at the end of today', () => {
    for (const range of ['7d', '30d', '90d', 'ytd'] as const) {
      const end = rangeEnd(range, NOW)
      expect(end).not.toBeNull()
      expect(isWithinRange(end!.getTime(), range, NOW)).toBe(true)
      expect(isWithinRange(end!.getTime() + 1, range, NOW)).toBe(false)
    }
    expect(rangeEnd('all', NOW)).toBeNull()
  })
})

describe('toDateInputValue', () => {
  it.each([
    [new Date(2026, 0, 5, 23, 59), '2026-01-05'],
    [new Date(2026, 11, 31), '2026-12-31'],
    [new Date(2026, 8, 9, 12), '2026-09-09'],
  ])('formats %s as yyyy-mm-dd', (date: Date, expected: string) => {
    expect(toDateInputValue(date)).toBe(expected)
  })
})

describe('timezone and DST handling', () => {
  it('round-trips local calendar dates across DST boundaries', () => {
    for (const value of ['2026-03-07', '2026-03-08', '2026-03-09', '2026-11-01']) {
      const date = fromDateInputValue(value)
      expect(date).not.toBeNull()
      expect(date?.getHours()).toBe(0)
      expect(date && toDateInputValue(date)).toBe(value)
    }
  })

  it('keeps local midnight when adding days across DST', () => {
    const start = fromDateInputValue('2026-03-07')
    expect(start).not.toBeNull()
    const end = addDays(start as Date, 2)
    expect(end.getHours()).toBe(0)
    expect(toDateInputValue(end)).toBe('2026-03-09')
  })

  it('formats the local calendar date and time for a DST instant', () => {
    setIntlContext({ locale: 'en-US' })
    const date = new Date(2026, 6, 4, 9, 5)
    expect(formatDate(date)).toBe('Jul 4, 2026')
    expect(formatTime(date)).toBe('9:05 AM')
  })

  it('starts ranges at local midnight across a DST change', () => {
    const start = rangeStart('30d', new Date(2026, 2, 15, 12))
    expect(start).not.toBeNull()
    expect(start?.getHours()).toBe(0)
    expect(start?.getMinutes()).toBe(0)
  })
})

describe('fromDateInputValue', () => {
  it.each(['2026-10-08', '2026-01-01', '2026-12-31', '2024-02-29'])(
    'parses %s at local midnight',
    (value) => {
      const date = fromDateInputValue(value)
      expect(date).not.toBeNull()
      expect(date?.getHours()).toBe(0)
      expect(date && toDateInputValue(date)).toBe(value)
    },
  )

  it.each([
    '2026-02-30',
    '2026-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-1-1',
    '08-10-2026',
    '',
    'not a date',
  ])('rejects %s', (value) => {
    expect(fromDateInputValue(value)).toBeNull()
  })
})

describe('mergeDateInputWithTime', () => {
  it('keeps the original local clock time including milliseconds', () => {
    const original = new Date(2026, 2, 7, 14, 35, 22, 456).getTime()
    const merged = mergeDateInputWithTime('2026-03-10', original)
    expect(merged).not.toBeNull()
    const date = new Date(merged as number)
    expect(toDateInputValue(date)).toBe('2026-03-10')
    expect([date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()]).toEqual(
      [14, 35, 22, 456],
    )
  })

  it('uses local midnight for a new timestamp and returns null for invalid input', () => {
    const merged = mergeDateInputWithTime('2026-03-10', null)
    expect(merged).toBe(fromDateInputValue('2026-03-10')?.getTime())
    expect(mergeDateInputWithTime('2026-02-30', 123)).toBeNull()
  })
})
