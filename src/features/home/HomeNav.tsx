import { useRef, useState } from 'react'
import { useI18n } from '../../shared/i18n'
import { LangSwitch } from '../../shared/ui/LangSwitch'
import { LogoMark } from '../../shared/ui/LogoMark'
import { MenuIcon } from './icons'
import { T, useHomeText } from './text'

export function HomeNav() {
  const { t } = useI18n()
  const h = useHomeText()
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)

  return (
    <header
      className="home-nav"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return
        close()
        menu.current?.focus()
      }}
    >
      <a className="home-logo" href="#home" aria-label={t('brandHome')} onClick={close}>
        <LogoMark size={34} accent="var(--color-accent-soft)" />
      </a>
      <LangSwitch />
      <nav className="home-navbar" id="home-navbar" data-open={open} aria-label={h('navLabel')} onClick={close}>
        <a href="#home" aria-current="page">
          <T k="navHome" />
        </a>
        <span className="home-navbar__line" aria-hidden="true" />
        <a href="#how">
          <T k="navHow" />
        </a>
        <a href="#shows">
          <T k="navShows" />
        </a>
        <a id="home-nav-sources" href="#sources">
          <T k="navSources" />
        </a>
        <a id="home-menu-open" className="home-btn home-btn--accent home-navbar__open" href="#list">
          <T k="open" />
        </a>
      </nav>
      <a id="home-nav-open" className="home-btn home-btn--accent home-nav__cta" href="#list">
        <T k="open" />
      </a>
      <button
        ref={menu}
        type="button"
        className="home-menu-btn"
        aria-label={h(open ? 'menuClose' : 'menuOpen')}
        aria-expanded={open}
        aria-controls="home-navbar"
        onClick={() => setOpen(!open)}
      >
        <MenuIcon open={open} />
      </button>
    </header>
  )
}
