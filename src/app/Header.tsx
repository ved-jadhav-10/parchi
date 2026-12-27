import { useI18n } from '../shared/i18n'
import type { Lang } from '../shared/types'
import { LogoMark } from '../shared/ui/LogoMark'

const LANGUAGES: [Lang, string][] = [
  ['en', 'English'],
  ['hi', 'हिन्दी'],
]

export function Header() {
  const { lang, setLang, t } = useI18n()
  return (
    <header className="app-header">
      <p className="brand">
        <LogoMark size={36} />
        <span lang="en">Parchi</span>
      </p>
      <div className="lang-switch" role="group" aria-label={t('languageLabel')}>
        {LANGUAGES.map(([code, label]) => (
          <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}>
            {label}
          </button>
        ))}
      </div>
    </header>
  )
}
