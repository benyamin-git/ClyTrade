import { Link } from 'react-router'
import { ArrowRight, BookOpen } from 'lucide-react'
import { getDoc, getDocGroups } from '@/docs/registry'
import { useI18n } from '@/i18n/I18nContext'
import { ViewportPage } from '@/ui/layout/ViewportPage'

export function DocsHomePage() {
  const { t, locale } = useI18n()
  const groups = getDocGroups(locale, t)
  const featured = getDoc('trading-concepts-and-terminology', locale, t)

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4">
        {featured ? (
          <section className="glass-panel">
            <div className="flex flex-col gap-3 p-4">
              <p className="type-label text-primary">{t('docs.featured.title')}</p>
              <h2 className="type-title text-on-surface">{featured.title}</h2>
              <p className="text-sm text-on-surface-variant">{t('docs.featured.promo')}</p>
              <div>
                <Link
                  to={`/documentation/${featured.slug}`}
                  className="state-layer inline-flex h-control shrink-0 items-center justify-center gap-2 rounded-app-sm bg-primary px-4 text-sm font-semibold whitespace-nowrap text-on-primary transition-colors"
                >
                  <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                  {t('docs.featured.open')}
                </Link>
              </div>
            </div>
          </section>
        ) : null}

        <div className="flex flex-col gap-6">
          {groups.map((group) => {
            const docs = group.docs.filter((doc) => doc.slug !== 'trading-concepts-and-terminology')
            if (docs.length === 0) return null
            return (
              <section key={group.name} className="flex flex-col gap-2">
                <h2 className="type-label px-1 text-on-surface-variant">{group.name}</h2>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {docs.map((doc) => (
                    <li key={doc.slug}>
                      <Link
                        to={`/documentation/${doc.slug}`}
                        className="glass-sub flex h-full w-full flex-col gap-1 p-4 text-start"
                      >
                        <span className="flex items-center gap-2">
                          <BookOpen
                            aria-hidden="true"
                            className="size-4 shrink-0 text-on-surface-variant"
                          />
                          <span className="text-sm font-semibold text-on-surface">{doc.title}</span>
                        </span>
                        <span className="text-sm text-on-surface-variant">{doc.summary}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
    </ViewportPage>
  )
}
