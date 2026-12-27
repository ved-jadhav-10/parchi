import { useI18n } from '../i18n'
import type { Source } from '../types'
import './sources.css'

/** Pages offered to read, which must not be called the source of our wording (see build-side-effects.ts). */
const isFurtherReading = (s: Source) => new URL(s.url).hostname.endsWith('nhs.uk')

export function Sources({ sources }: { sources: Source[] }) {
  const { t } = useI18n()
  if (!sources.length) return null
  const numbered = sources.filter((s) => !isFurtherReading(s))
  return (
    <p className="sources">
      {sources.map((s, i) => (
        <a key={s.url + i} href={s.url} target="_blank" rel="noopener noreferrer" title={s.label}>
          {isFurtherReading(s) ? t('furtherReading') : numbered.length > 1 ? t('sourceNumber', { n: numbered.indexOf(s) + 1 }) : t('source')}
          <span className="visually-hidden">
            : {s.label.replace(/^Further reading: /, '')}. {t('newTab')}
          </span>
        </a>
      ))}
    </p>
  )
}
