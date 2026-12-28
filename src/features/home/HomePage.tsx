import { useEffect, type MouseEvent } from 'react'
import { useI18n } from '../../shared/i18n'
import { LogoMark } from '../../shared/ui/LogoMark'
import { Figures } from './Figures'
import { Hero } from './Hero'
import { HomeNav } from './HomeNav'
import { isSection, landOn } from './landOn'
import { Closing, Compare, HowItWorks, ShowsAndLimits } from './Sections'
import { StackedSections } from './StackedSections'
import { T, useHomeText } from './text'
import './home.css'

/** How the page was reached: opened, by a link, or by going back or forward. */
export type Arrival = 'load' | 'link' | 'history'

/** The link to another page that was last used, to be returned to. */
let leftBy = ''

const toTop = () => {
  scrollTo({ top: 0, behavior: 'instant' })
  document.getElementById('home-title')?.focus({ preventScroll: true })
}

/** Links within the page are followed here, so that they also work when the address already says so. */
function follow(e: MouseEvent) {
  const link = (e.target as Element).closest('a')
  if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  const to = link.hash.slice(1)
  if (to === 'list' || to === 'sources') {
    leftBy = link.id
    return
  }
  if (to !== 'home' && !isSection(to)) return
  e.preventDefault()
  if (location.hash !== link.hash) history.pushState({ seen: true }, '', link.hash)
  if (to === 'home') toTop()
  else landOn(to)
}

export function HomePage({ arrival }: { arrival: () => Arrival }) {
  const { t } = useI18n()
  const h = useHomeText()

  useEffect(() => {
    const how = arrival()
    const section = location.hash.slice(1)
    // going back, the browser puts the page where it was
    if (how === 'history') document.getElementById(leftBy)?.focus({ preventScroll: true })
    else if (isSection(section)) landOn(section)
    else if (how === 'link') toTop()

    // an address typed or opened while the page is shown
    const moved = () => {
      if (arrival() === 'link' && isSection(location.hash.slice(1))) landOn(location.hash.slice(1))
    }
    addEventListener('hashchange', moved)
    return () => removeEventListener('hashchange', moved)
  }, [arrival])

  return (
    <div className="home-page" onClick={follow}>
      <HomeNav />
      <main>
        <Hero />
        <Figures />
        <StackedSections>
          <HowItWorks />
          <Compare />
          <ShowsAndLimits />
        </StackedSections>
        <Closing />
      </main>
      <footer className="home-footer">
        <div>
          <a className="home-footer__brand" href="#home" aria-label={t('brandHome')}>
            <LogoMark size={34} />
            <span lang="en">Parchi</span>
          </a>
          <p>{t('footer')}</p>
        </div>
        <nav aria-label={h('footerNav')}>
          <a href="#how">
            <T k="navHow" />
          </a>
          <a href="#shows">
            <T k="navShows" />
          </a>
          <a id="home-foot-sources" href="#sources">
            <T k="navSources" />
          </a>
          <a id="home-foot-open" href="#list">
            <T k="open" />
          </a>
        </nav>
      </footer>
    </div>
  )
}
