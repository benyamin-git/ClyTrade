import { useState } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'
import { getDoc, getDocGroups, type DocEntry } from '@/docs/registry'
import { useI18n } from '@/i18n/I18nContext'
import { Button } from '@/ui/components/Button'
import { Markdown } from '@/ui/components/Markdown'
import { Sheet } from '@/ui/components/Sheet'
import { ViewportPage } from '@/ui/layout/ViewportPage'

export function DocumentationPage() {
  const { t, locale } = useI18n()
  const [openDoc, setOpenDoc] = useState<DocEntry | null>(null)
  const groups = getDocGroups(locale, t)
  const featured = getDoc('getting-started', locale, t)

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4">
        {featured ? (
          <section className="rounded-app-md border border-primary-line bg-primary-surface">
            <div className="flex flex-col gap-3 p-4 sm:p-5">
              <p className="type-label text-primary">{t('docs.featured.title')}</p>
              <h2 className="type-title text-on-surface">{featured.title}</h2>
              <p className="text-sm text-on-surface-variant">{t('docs.featured.promo')}</p>
              <div>
                <Button
                  icon={<ArrowRight className="rtl:rotate-180" />}
                  onClick={() => setOpenDoc(featured)}
                >
                  {t('docs.featured.open')}
                </Button>
              </div>
            </div>
          </section>
        ) : null}

        <div className="flex flex-col gap-6">
          {groups.map((group) => {
            const docs = group.docs.filter((doc) => doc.slug !== 'getting-started')
            if (docs.length === 0) return null
            return (
              <section key={group.name} className="flex flex-col gap-2">
                <h2 className="type-label px-1 text-on-surface-variant">{group.name}</h2>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {docs.map((doc) => (
                    <li key={doc.slug}>
                      <button
                        type="button"
                        onClick={() => setOpenDoc(doc)}
                        className="flex h-full w-full flex-col gap-1 rounded-app-md border border-outline-variant bg-surface-container-low p-4 text-start transition-colors hover:bg-surface-container"
                      >
                        <span className="flex items-center gap-2">
                          <BookOpen
                            aria-hidden="true"
                            className="size-4 shrink-0 text-on-surface-variant"
                          />
                          <span className="text-sm font-semibold text-on-surface">{doc.title}</span>
                        </span>
                        <span className="text-sm text-on-surface-variant">{doc.summary}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>

        <Sheet
          open={openDoc !== null}
          onClose={() => setOpenDoc(null)}
          title={openDoc?.title ?? ''}
        >
          {openDoc ? <Markdown>{openDoc.body}</Markdown> : null}
        </Sheet>
      </div>
    </ViewportPage>
  )
}
