import { useRef, useState, type ComponentType } from 'react'
import { useI18n } from '../../shared/i18n'
import type { ScanDialogProps } from './ScanDialog'
import './scan-button.css'

export type ScanProps = Omit<ScanDialogProps, 'onClose'>

/** The whole feature, apart from this button, is fetched when it is first used. */
export function ScanButton(props: ScanProps) {
  const { t } = useI18n()
  const button = useRef<HTMLButtonElement>(null)
  const [Dialog, setDialog] = useState<ComponentType<ScanDialogProps> | null>(null)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)

  const start = () => {
    setFailed(false)
    import('./ScanDialog').then(
      (m) => {
        setDialog(() => m.ScanDialog)
        setOpen(true)
      },
      () => setFailed(true),
    )
  }
  const close = (added: boolean) => {
    setOpen(false)
    if (!added) button.current?.focus()
  }

  return (
    <div className="scan-start">
      <button ref={button} type="button" className="btn scan-open" aria-haspopup="dialog" onClick={start}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5" />
        </svg>
        {t('scanOpen')}
      </button>
      {failed && (
        <p role="alert" className="scan-start-failed">
          {t('scanNotLoaded')}
        </p>
      )}
      {open && Dialog && <Dialog {...props} onClose={close} />}
    </div>
  )
}
