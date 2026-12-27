import { useEffect, useRef } from 'react'
import { MyList } from '../features/my-list'
import { Sources } from '../features/sources'
import { useI18n } from '../shared/i18n'
import { Header } from './Header'
import { UpdateBar } from './UpdateBar'
import { useRoute } from './useRoute'
import './app.css'

export function App() {
  const { lang, t } = useI18n()
  // Fetched only when Hindi is in use; without it the device font shows.
  useEffect(() => {
    if (lang === 'hi') void import('./hindi-font').catch(() => {})
  }, [lang])
  const route = useRoute()
  const sourcesLink = useRef<HTMLAnchorElement>(null)
  const was = useRef(route)
  // coming back, the reader is returned to the link they left by; the Sources page takes focus itself
  useEffect(() => {
    if (was.current === 'sources' && route === 'list') sourcesLink.current?.focus()
    was.current = route
  }, [route])
  return (
    <div className="page">
      <Header />
      <UpdateBar />
      <main>
        {/* hidden, not removed, so that the list survives a visit to the other page */}
        <div hidden={route !== 'list'}>
          <MyList active={route === 'list'} />
        </div>
        {route === 'sources' && <Sources />}
      </main>
      <footer>
        <p>{t('footer')}</p>
        <p className="footer-links">
          <a ref={sourcesLink} href="#sources" aria-current={route === 'sources' ? 'page' : undefined}>
            {t('sourcesLink')}
          </a>
        </p>
      </footer>
    </div>
  )
}
