import { Component, type ReactNode } from 'react'
import { initialLang, translate } from '../shared/i18n'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    const lang = initialLang()
    return (
      <div className="page" role="alert">
        <p>{translate(lang, 'crashed')}</p>
        <button type="button" className="btn" onClick={() => location.reload()}>
          {translate(lang, 'reload')}
        </button>
      </div>
    )
  }
}
