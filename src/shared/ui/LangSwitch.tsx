import { useI18n } from '../i18n'
import type { Lang } from '../types'
import './lang-switch.css'

const LANGUAGES: [Lang, string][] = [
  ['en', 'English'],
  ['hi', 'हिन्दी'],
]

export function LangSwitch() {
  const { lang, setLang, t } = useI18n()
  return (
    <div className="lang-switch" role="group" aria-label={t('languageLabel')}>
      {LANGUAGES.map(([code, label]) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}>
          {label}
        </button>
      ))}
    </div>
  )
}
