import { useI18n } from '../../shared/i18n'
import type { useSaving } from './useSaving'

/** Off unless the user asks: phones are often shared and this is health information. */
export function SaveControl({ saving }: { saving: ReturnType<typeof useSaving> }) {
  const { t } = useI18n()
  const { status, problem } = saving
  const on = status === 'on' || status === 'elsewhere'
  return (
    <div className="save">
      <label className="save-label">
        <input type="checkbox" checked={on} disabled={status === 'newer'} onChange={on ? saving.turnOff : saving.turnOn} aria-describedby="save-note" />
        <span>{t('keepList')}</span>
      </label>
      <p id="save-note" className="save-note">
        {t('keepListNote')}
      </p>
      <div role="status">
        {problem && <p className="save-problem">{t(problem)}</p>}
        {status === 'elsewhere' && <p className="save-problem">{t('savedElsewhere')}</p>}
        {status === 'newer' && <p className="save-problem">{t('savedNewer')}</p>}
      </div>
      {status === 'elsewhere' && (
        <div className="save-choices">
          <button type="button" className="btn" onClick={saving.showSaved}>
            {t('showSavedList')}
          </button>
          <button type="button" className="btn" onClick={saving.keepThis}>
            {t('saveThisList')}
          </button>
        </div>
      )}
      {status === 'newer' && (
        <button type="button" className="btn" onClick={saving.turnOff}>
          {t('deleteSaved')}
        </button>
      )}
    </div>
  )
}
