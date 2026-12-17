import { getDoc } from '@/docs/registry'
import { useI18n } from '@/i18n/I18nContext'
import { Markdown } from '@/ui/components/Markdown'
import { ViewportPage } from '@/ui/layout/ViewportPage'

export function DocPage({ slug }: { slug: string }) {
  const { t, locale } = useI18n()
  const doc = getDoc(slug, locale, t)
  if (!doc) return null

  return (
    <ViewportPage tabIndex={0} className="gap-4 overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl shrink-0">
        <h1 className="type-heading mb-4 text-on-surface">{doc.title}</h1>
        <Markdown>{doc.body}</Markdown>
      </div>
    </ViewportPage>
  )
}
