import { getDoc } from '@/docs/registry'
import { useI18n } from '@/i18n/I18nContext'
import { Markdown } from '@/ui/components/Markdown'
import { ViewportPage } from '@/ui/layout/ViewportPage'

export function DocPage({ slug }: { slug: string }) {
  const { t, locale } = useI18n()
  const doc = getDoc(slug, locale, t)
  if (!doc) return null

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <article className="glass-panel mx-auto flex w-full max-w-4xl flex-col gap-3 p-4 sm:p-6">
        <h1 className="type-heading text-on-surface">{doc.title}</h1>
        <Markdown>{doc.body}</Markdown>
      </article>
    </ViewportPage>
  )
}
