import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { getIntlContext } from '@/lib/intl'
import { I18nProvider } from './I18nProvider'
import { clearStoredLanguage, LANGUAGE_STORAGE_KEY } from './locales'
import { useI18n } from './I18nContext'

function Probe() {
  const { locale, dir, t } = useI18n()
  return (
    <span>
      {locale}|{dir}|{t('nav.journal')}
    </span>
  )
}

function RecordingProbe({ onRender }: { onRender: (locale: string) => void }) {
  const { locale } = useI18n()
  onRender(getIntlContext().locale)
  return <span>{locale}</span>
}

describe('I18nProvider', () => {
  it('applies the preference to the document and storage', () => {
    const { getByText } = render(
      <I18nProvider preference="fa">
        <Probe />
      </I18nProvider>,
    )
    expect(getByText('fa|rtl|ژورنال')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('fa')
    expect(document.documentElement.dir).toBe('rtl')
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fa')
  })

  it('falls back to the stored language when uncontrolled', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fa')
    const { getByText } = render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    )
    expect(getByText('fa|rtl|ژورنال')).toBeInTheDocument()
  })

  it('renders english by default', () => {
    const { getByText } = render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    )
    expect(getByText('en|ltr|Journal')).toBeInTheDocument()
  })

  it('sets the shared intl context synchronously before children render', () => {
    const seen: string[] = []
    render(
      <I18nProvider preference="fa">
        <RecordingProbe onRender={(locale) => seen.push(locale)} />
      </I18nProvider>,
    )

    expect(seen[0]).toBe('fa-IR-u-nu-latn')
    expect(seen.every((locale) => locale === 'fa-IR-u-nu-latn')).toBe(true)
    expect(getIntlContext()).toEqual({
      locale: 'fa-IR-u-nu-latn',
      calendar: 'gregory',
      simplifiedNumbers: true,
    })
  })

  it('exposes simplified numbers and updates the intl context', () => {
    function NumberProbe() {
      const { simplifiedNumbers } = useI18n()
      return <span data-testid="simplified">{String(simplifiedNumbers)}</span>
    }
    const { rerender } = render(
      <I18nProvider preference="en" simplifiedNumbers={false}>
        <NumberProbe />
      </I18nProvider>,
    )
    expect(screen.getByTestId('simplified')).toHaveTextContent('false')
    expect(getIntlContext().simplifiedNumbers).toBe(false)

    rerender(
      <I18nProvider preference="en" simplifiedNumbers>
        <NumberProbe />
      </I18nProvider>,
    )
    expect(screen.getByTestId('simplified')).toHaveTextContent('true')
    expect(getIntlContext().simplifiedNumbers).toBe(true)
  })

  it('resets the shared intl context when it unmounts', () => {
    const { unmount } = render(
      <I18nProvider preference="fa">
        <Probe />
      </I18nProvider>,
    )
    expect(getIntlContext().locale).toBe('fa-IR-u-nu-latn')

    unmount()

    expect(getIntlContext()).toEqual({ locale: 'en-US' })
  })
})

describe('I18nProvider fresh language detection', () => {
  const originalLanguages = navigator.languages
  afterEach(() => {
    Object.defineProperty(navigator, 'languages', {
      value: originalLanguages,
      configurable: true,
    })
  })

  it('follows fresh detection whenever the preference is null, even with a stale mirror', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fa')
    Object.defineProperty(navigator, 'languages', { value: ['en-US'], configurable: true })
    const { getByText, rerender } = render(
      <I18nProvider preference={null}>
        <Probe />
      </I18nProvider>,
    )
    expect(getByText('en|ltr|Journal')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')

    Object.defineProperty(navigator, 'languages', { value: ['fa-IR'], configurable: true })
    rerender(
      <I18nProvider preference={null}>
        <Probe />
      </I18nProvider>,
    )
    expect(getByText('fa|rtl|ژورنال')).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('applies a locale change optimistically and rolls back on write failure', async () => {
    let rejectChange: (reason: unknown) => void = () => undefined
    const onPreferenceChange = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectChange = reject
        }),
    )
    function Switcher() {
      const { locale, setLocale } = useI18n()
      return (
        <>
          <span>{locale}</span>
          <button type="button" onClick={() => void setLocale('fa').catch(() => undefined)}>
            Switch
          </button>
        </>
      )
    }
    render(
      <I18nProvider preference="en" onPreferenceChange={onPreferenceChange}>
        <Switcher />
      </I18nProvider>,
    )
    await act(async () => {
      screen.getByRole('button', { name: 'Switch' }).click()
    })
    expect(screen.getByText('fa')).toBeInTheDocument()
    await act(async () => {
      rejectChange(new Error('write failed'))
      await Promise.resolve()
    })
    expect(screen.getByText('en')).toBeInTheDocument()
  })

  it('clears the stored language mirror explicitly', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fa')
    clearStoredLanguage()
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull()
  })

  it('clears the optimistic locale once the preference catches up or diverges', async () => {
    const onPreferenceChange = vi.fn(async () => undefined)
    function Switcher() {
      const { locale, setLocale } = useI18n()
      return (
        <>
          <span data-testid="locale">{locale}</span>
          <button type="button" onClick={() => void setLocale('fa')}>
            Switch
          </button>
        </>
      )
    }
    const { rerender } = render(
      <I18nProvider preference="en" onPreferenceChange={onPreferenceChange}>
        <Switcher />
      </I18nProvider>,
    )

    await act(async () => {
      screen.getByRole('button', { name: 'Switch' }).click()
    })
    expect(screen.getByTestId('locale')).toHaveTextContent('fa')

    rerender(
      <I18nProvider preference="fa" onPreferenceChange={onPreferenceChange}>
        <Switcher />
      </I18nProvider>,
    )
    expect(screen.getByTestId('locale')).toHaveTextContent('fa')

    rerender(
      <I18nProvider preference="en" onPreferenceChange={onPreferenceChange}>
        <Switcher />
      </I18nProvider>,
    )
    expect(screen.getByTestId('locale')).toHaveTextContent('en')
  })
})
