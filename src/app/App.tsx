import { useEffect } from 'react'
import { MyList } from '../features/my-list'
import { useI18n } from '../shared/i18n'
import { Header } from './Header'
import './app.css'

export function App() {
  const { lang, t } = useI18n()
  // Fetched only when Hindi is in use; without it the device font shows.
  useEffect(() => {
    if (lang === 'hi') void import('./hindi-font').catch(() => {})
  }, [lang])
  return (
    <div className="page">
      <Header />
      <main>
        <MyList />
      </main>
      <footer>
        <p>{t('footer')}</p>
      </footer>
    </div>
  )
}
