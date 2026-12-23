import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { resetIntlContext, setIntlContext } from '@/lib/intl'
import { I18nContext, type I18nContextValue } from './I18nContext'
import {
  DICTIONARIES,
  detectLocale,
  isLocale,
  localeDef,
  readStoredLanguage,
  writeStoredLanguage,
  type Locale,
} from './locales'
import { createTranslator } from './translate'

export interface I18nProviderProps {
  children: ReactNode
  preference?: Locale | null
  simplifiedNumbers?: boolean
  onPreferenceChange?: (locale: Locale) => void | Promise<void>
}

export function I18nProvider({
  children,
  preference,
  simplifiedNumbers = true,
  onPreferenceChange,
}: I18nProviderProps) {
  const [autoLocale, setAutoLocale] = useState<Locale>(() => readStoredLanguage() ?? detectLocale())
  const [optimistic, setOptimistic] = useState<{
    locale: Locale
    base: Locale | null | undefined
  } | null>(null)
  if (optimistic !== null && (preference === optimistic.locale || preference !== optimistic.base)) {
    setOptimistic(null)
  }
  const optimisticLocale =
    optimistic !== null && optimistic.base === preference ? optimistic.locale : null
  const resolvedAuto = preference === undefined ? autoLocale : detectLocale()
  const locale = optimisticLocale ?? preference ?? resolvedAuto
  const def = localeDef(locale)
  const intlContext = useMemo(
    () => ({ locale: def.intlLocale, calendar: def.calendar, simplifiedNumbers }),
    [def.intlLocale, def.calendar, simplifiedNumbers],
  )
  setIntlContext(intlContext)

  useEffect(() => {
    return () => resetIntlContext()
  }, [])

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = def.dir
    writeStoredLanguage(locale)
  }, [locale, def.dir])

  const setLocale = useCallback(
    async (next: Locale) => {
      if (!isLocale(next)) return
      const previous = autoLocale
      setAutoLocale(next)
      setOptimistic({ locale: next, base: preference })
      try {
        await onPreferenceChange?.(next)
      } catch (error) {
        setAutoLocale(previous)
        setOptimistic(null)
        throw error
      }
    },
    [autoLocale, onPreferenceChange, preference],
  )

  const t = useMemo(() => createTranslator(DICTIONARIES[locale]), [locale])

  const value: I18nContextValue = { locale, dir: def.dir, simplifiedNumbers, t, setLocale }

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
