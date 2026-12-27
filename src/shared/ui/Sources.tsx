import { useI18n } from '../i18n'
import type { Source } from '../types'
import './sources.css'

export function Sources({ sources }: { sources: Source[] }) {
  const { t } = useI18n()
  if (!sources.length) return null
  return (
    <p className="sources">
      {sources.map((s, i) => (
        <a key={s.url + i} href={s.url} target="_blank" rel="noopener noreferrer" title={s.label}>
          {sources.length > 1 ? t('sourceNumber', { n: i + 1 }) : t('source')}
          <span className="visually-hidden">
            : {s.label}. {t('newTab')}
          </span>
        </a>
      ))}
    </p>
  )
}
