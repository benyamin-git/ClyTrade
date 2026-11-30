import { useState } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'
import { getDoc, getDocGroups, type DocEntry } from '@/docs/registry'
import { useI18n } from '@/i18n/I18nContext'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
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
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        {featured ? (
          <section className="rounded-app-md border border-primary/40 bg-primary-container/20">
            <div className="flex flex-col gap-3 p-4 sm:p-5">
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                {t('docs.featured.title')}
              </p>
              <h2 className="text-lg font-semibold text-on-surface">{featured.title}</h2>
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

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          {groups.map((group) => (
            <Card key={group.name} title={group.name}>
              <ul className="flex flex-col divide-y divide-outline-variant/40">
                {group.docs
                  .filter((doc) => doc.slug !== 'getting-started')
                  .map((doc) => (
                    <li key={doc.slug}>
                      <button
                        type="button"
                        onClick={() => setOpenDoc(doc)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-on-surface/5"
                      >
                        <BookOpen className="size-4 shrink-0 text-on-surface-variant" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{doc.title}</span>
                          <span className="block truncate text-2xs text-on-surface-variant">
                            {doc.summary}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            </Card>
          ))}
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
