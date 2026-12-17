import { CircleHelp } from 'lucide-react'
import { useNavigate } from 'react-router'
import { getDoc } from '@/docs/registry'
import { useI18n } from '@/i18n/I18nContext'
import { IconButton } from './IconButton'

export function HelpButton({ docSlug, className }: { docSlug: string; className?: string }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const doc = getDoc(docSlug, locale, t)
  if (!doc) return null

  return (
    <IconButton
      label={t('common.about', { title: doc.title })}
      size="sm"
      onClick={() => navigate(`/documentation/${docSlug}`)}
      className={className}
    >
      <CircleHelp />
    </IconButton>
  )
}
