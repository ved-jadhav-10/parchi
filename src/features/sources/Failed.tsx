import { useI18n } from '../../shared/i18n'

/** Kept apart from the page, so it is there when the page's own file is not. */
export function Failed() {
  const { t } = useI18n()
  return (
    <div role="alert">
      <p>{t('sourcesFailed')}</p>
      <p>
        <a className="src-back" href="#">
          {t('sourcesBack')}
        </a>
      </p>
    </div>
  )
}
