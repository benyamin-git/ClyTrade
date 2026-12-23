import { describe, expect, it } from 'vitest'
import {
  formatCompact,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatPrice,
  parseNumberInput,
} from './format'
import { setIntlContext } from './intl'

describe('parseNumberInput', () => {
  it.each([
    ['1234.5', 1234.5],
    ['1,234.5', 1234.5],
    ['1,000,000', 1000000],
    [' 42 ', 42],
    ['-1,234.5', -1234.5],
    ['+42', 42],
    ['1e3', 1000],
    ['۱۲۳۴٫۵', 1234.5],
    ['١٢٣٤٫٥', 1234.5],
    ['۱٬۲۳۴', 1234],
    ['12%', 12],
    ['۵٪', 5],
    ['50 %', 50],
    ['۵۰ ٪', 50],
    ['', null],
    ['abc', null],
    ['12abc', null],
    ['1,2,3', null],
    ['12,34', null],
    ['1,2345', null],
    ['1,,234', null],
    ['1.2.3', null],
    ['Infinity', null],
    ['0x10', null],
    ['0b10', null],
    ['0o10', null],
    ['−42', -42],
    ['.5', 0.5],
    ['1.', 1],
    ['1e-2', 0.01],
  ])('parses %s', (raw, expected) => {
    expect(parseNumberInput(raw)).toEqual(expected)
  })
})

describe('formatNumber', () => {
  it('returns a placeholder for non-finite values', () => {
    expect(formatNumber(Number.NaN)).toBe('—')
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('—')
  })

  it('uses latin digits and the active locale grouping in detailed mode', () => {
    setIntlContext({ locale: 'fa-IR-u-nu-latn', simplifiedNumbers: false })
    expect(formatNumber(1234.5, { maximumFractionDigits: 1 })).toBe('1,234.5')
  })

  it('rounds to four significant digits by default', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatNumber(1234.567890123)).toBe('1,235')
    expect(formatNumber(0.01234567)).toBe('0.01235')
    expect(formatNumber(960)).toBe('960')
    expect(formatNumber(1234567.89)).toBe('1,235,000')
  })

  it('keeps tighter caller fraction caps while simplified', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatNumber(0.123456, { maximumFractionDigits: 2 })).toBe('0.12')
    expect(formatNumber(123.456, { maximumFractionDigits: 2 })).toBe('123.5')
  })
})

describe('formatCurrency', () => {
  it('renders toman with its localized symbol in detailed mode', () => {
    setIntlContext({ locale: 'fa-IR-u-nu-latn', simplifiedNumbers: false })
    expect(formatCurrency(1234.5, 'IRT')).toBe('1,234.5 تومان')
  })

  it('keeps the currency default fraction digits in detailed mode', () => {
    setIntlContext({ locale: 'en-US', simplifiedNumbers: false })
    expect(formatCurrency(1234.5, 'USD')).toBe('$1,234.50')
    expect(formatCurrency(1234.5, 'JPY')).toBe('¥1,235')
    expect(formatCurrency(1234.5, 'KRW')).toBe('₩1,235')
  })

  it('still lets callers override fraction digits in detailed mode', () => {
    setIntlContext({ locale: 'en-US', simplifiedNumbers: false })
    expect(formatCurrency(1234.5, 'JPY', { maximumFractionDigits: 2 })).toBe('¥1,234.5')
  })

  it('drops cents and rounds to four significant digits by default', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatCurrency(6823.5, 'USD')).toBe('$6,824')
    expect(formatCurrency(-3314.52, 'USD')).toBe('-$3,315')
    expect(formatCurrency(960, 'USD')).toBe('$960')
    expect(formatCurrency(0, 'USD')).toBe('$0')
    expect(formatCurrency(15423.78, 'USD')).toBe('$15,420')
  })

  it('simplifies custom and zero-decimal currencies', () => {
    setIntlContext({ locale: 'fa-IR-u-nu-latn' })
    expect(formatCurrency(1234.5, 'IRT')).toBe('1,235 تومان')
    setIntlContext({ locale: 'en-US' })
    expect(formatCurrency(1234.5, 'JPY')).toBe('¥1,235')
  })

  it('returns a placeholder for non-finite values', () => {
    expect(formatCurrency(Number.NaN)).toBe('—')
  })
})

describe('formatPercent', () => {
  it.each([
    ['en-US', 12.5, 1, '12.5%'],
    ['fa-IR-u-nu-latn', 12.5, 1, '12.5%'],
    ['tr-TR-u-nu-latn', 12.5, 1, '%12,5'],
  ] as const)('formats %s with the locale percent sign', (locale, value, digits, expected) => {
    setIntlContext({ locale })
    expect(formatPercent(value, digits)).toBe(expected)
  })

  it('returns a placeholder for non-finite values', () => {
    expect(formatPercent(Number.NaN)).toBe('—')
  })
})

describe('formatCompact', () => {
  it.each([
    [1234, '1.23K'],
    [1500000, '1.5M'],
    [0, '0'],
  ])('compacts %s', (value, expected) => {
    setIntlContext({ locale: 'en-US' })
    expect(formatCompact(value)).toBe(expected)
  })

  it('returns a placeholder for non-finite values', () => {
    expect(formatCompact(Number.NEGATIVE_INFINITY)).toBe('—')
  })
})

describe('formatPrice', () => {
  it.each([
    [1234.5678, undefined, '1,234.57'],
    [12.3456789, undefined, '12.3457'],
    [0.123456789, undefined, '0.12345679'],
    [12.345, 1, '12.3'],
    [0, undefined, '0'],
  ])('formats %s with %s decimals in detailed mode', (value, decimals, expected) => {
    setIntlContext({ locale: 'en-US', simplifiedNumbers: false })
    expect(formatPrice(value, decimals)).toBe(expected)
  })

  it.each([
    [1234.5678, undefined, '1,235'],
    [12.3456789, undefined, '12.35'],
    [0.123456789, undefined, '0.1235'],
    [12.345, 1, '12.3'],
    [0, undefined, '0'],
  ])('simplifies %s with %s decimals by default', (value, decimals, expected) => {
    setIntlContext({ locale: 'en-US' })
    expect(formatPrice(value, decimals)).toBe(expected)
  })

  it('returns a placeholder for non-finite values', () => {
    expect(formatPrice(Number.NaN)).toBe('—')
  })
})

describe('negative zero and invalid currency handling', () => {
  it('normalises negative zero in detailed mode', () => {
    setIntlContext({ locale: 'en-US', simplifiedNumbers: false })
    expect(formatNumber(-0)).toBe('0')
    expect(formatCurrency(-0, 'USD')).toBe('$0.00')
    expect(formatPercent(-0)).toBe('0%')
    expect(formatPrice(-0)).toBe('0')
    expect(formatCompact(-0)).toBe('0')
  })

  it('normalises negative zero in simplified mode', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatNumber(-0)).toBe('0')
    expect(formatCurrency(-0, 'USD')).toBe('$0')
    expect(formatPrice(-0)).toBe('0')
  })

  it('normalises negative zero after rounding in detailed mode', () => {
    setIntlContext({ locale: 'en-US', simplifiedNumbers: false })
    expect(formatNumber(-0.0001, { maximumFractionDigits: 2 })).toBe('0')
    expect(formatPercent(-0.004)).toBe('0%')
    expect(formatCurrency(-0.004, 'USD')).toBe('$0.00')
    expect(formatCompact(-0.0001)).toBe('0')
  })

  it('normalises negative values that round to zero in simplified mode', () => {
    setIntlContext({ locale: 'en-US' })
    expect(formatNumber(-0.0001, { maximumFractionDigits: 2 })).toBe('0')
    expect(formatPercent(-0.004)).toBe('0%')
    expect(formatCompact(-0.0001)).toBe('0')
    expect(formatCurrency(-0.0001, 'USD', { maximumFractionDigits: 2 })).toBe('$0.00')
    expect(formatCurrency(-0.0001, 'IRT', { maximumFractionDigits: 2 })).toBe('0 تومان')
  })

  it('falls back safely when Intl rejects a currency code', () => {
    setIntlContext({ locale: 'en-US', simplifiedNumbers: false })
    expect(formatCurrency(12.5, 'INVALID')).toBe('INVALID 12.5')
    expect(formatCurrency(12.5, 'US')).toBe('US 12.5')
    setIntlContext({ locale: 'en-US' })
    expect(formatCurrency(1234.5, 'INVALID')).toBe('INVALID 1,235')
  })
})
