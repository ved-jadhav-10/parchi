import { useCallback, useEffect, useRef, useState } from 'react'
import { HomePage } from '../features/home'
import { MyList } from '../features/my-list'
import { Sources } from '../features/sources'
import { useI18n } from '../shared/i18n'
import { Header } from './Header'
import { UpdateBar } from './UpdateBar'
import { useListWarmup } from './useListWarmup'
import { arrival, useRoute } from './useRoute'
import './app.css'

export function App() {
  const { lang, t } = useI18n()
  // Fetched only when Hindi is in use; without it the device font shows.
  useEffect(() => {
    if (lang === 'hi') void import('./hindi-font').catch(() => {})
  }, [lang])
  const route = useRoute()
  const home = route === 'home'
  // the list is made when first needed, and kept from then on
  const [listMade, setListMade] = useState(route === 'list')
  if (route === 'list' && !listMade) setListMade(true)
  useListWarmup(home && !listMade, useCallback(() => setListMade(true), []))

  const sourcesLink = useRef<HTMLAnchorElement>(null)
  const was = useRef(route)
  // the home and Sources pages look after their own focus
  useEffect(() => {
    const from = was.current
    was.current = route
    if (route !== 'list' || from === 'list') return
    // coming back, the reader is returned to the link they left by
    if (from === 'sources') sourcesLink.current?.focus()
    else if (arrival() === 'link') {
      scrollTo({ top: 0, behavior: 'instant' })
      document.querySelector<HTMLElement>('.my-list h1')?.focus({ preventScroll: true })
    }
  }, [route])

  return (
    <div className={home ? 'home' : 'page'}>
      {!home && <Header />}
      <UpdateBar />
      {home && <HomePage arrival={arrival} />}
      <main hidden={home}>
        {/* hidden, not removed, so that the list survives a visit to another page */}
        <div hidden={route !== 'list'}>{listMade && <MyList active={route === 'list'} />}</div>
        {route === 'sources' && <Sources />}
      </main>
      {!home && (
        <footer>
          <p>{t('footer')}</p>
          <p className="footer-links">
            <a ref={sourcesLink} href="#sources" aria-current={route === 'sources' ? 'page' : undefined}>
              {t('sourcesLink')}
            </a>
          </p>
        </footer>
      )}
    </div>
  )
}
