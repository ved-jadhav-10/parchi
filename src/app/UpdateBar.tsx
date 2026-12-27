import { useState, useSyncExternalStore } from 'react'
import { useI18n } from '../shared/i18n'
import { reloadForUpdate, updateReady } from '../shared/offline'

/** Said once a newer version is out. The page is only reloaded when asked to. */
export function UpdateBar() {
  const { t } = useI18n()
  const ready = useSyncExternalStore(updateReady.subscribe, updateReady.get)
  const [failed, setFailed] = useState(false)
  return (
    // the region is there beforehand, so that what appears in it is announced
    <div role="status">
      {ready && (
        <div className="update-bar">
          <p>
            <strong>{t('updateReady')}</strong> {t(failed ? 'updateNotKept' : 'updateKeeps')}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setFailed(!reloadForUpdate())}>
            {t('updateReload')}
          </button>
        </div>
      )}
    </div>
  )
}
