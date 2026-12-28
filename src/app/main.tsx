import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import '../shared/styles/tokens.css'
import '../shared/styles/base.css'
import { hasKeptList } from '../features/my-list'
import { I18nProvider } from '../shared/i18n'
import { App } from './App'
import { ErrorBoundary } from './ErrorBoundary'

// someone with a list on this device has come for it, not for the home page
if (!location.hash && hasKeptList()) history.replaceState(history.state, '', '#list')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <I18nProvider>
        <App />
      </I18nProvider>
    </ErrorBoundary>
  </StrictMode>,
)
