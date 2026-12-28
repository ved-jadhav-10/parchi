import { useI18n } from '../shared/i18n'
import { LangSwitch } from '../shared/ui/LangSwitch'
import { LogoMark } from '../shared/ui/LogoMark'

export function Header() {
  const { t } = useI18n()
  return (
    <header className="app-header">
      <a className="brand" href="#home" aria-label={t('brandHome')}>
        <LogoMark size={36} />
        <span lang="en">Parchi</span>
      </a>
      <LangSwitch />
    </header>
  )
}
