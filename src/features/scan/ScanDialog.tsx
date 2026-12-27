import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useI18n, type MessageKey } from '../../shared/i18n'
import type { IdentifiedItem } from '../../shared/types'
import { Mixed } from '../../shared/ui/Mixed'
import { OCR_DOWNLOAD_MB } from './assets'
import { MAX_IMAGE_BYTES, MAX_PAGES, MAX_PDF_BYTES, ScanError, type ScanProblem } from './file'
import { readFile, type Found, type Progress, type ScanResult } from './read'
import './scan.css'

export interface ScanDialogProps {
  identify(text: string): Promise<IdentifiedItem>
  /** the name to show and one line saying what is in a matched item */
  describe(item: IdentifiedItem): { name: string; contents: string }
  onAdd(queries: string[]): void
  onClose(added: boolean): void
}

type State =
  | { step: 'choose' }
  | { step: 'working'; progress: Progress }
  | { step: 'results'; result: ScanResult; ticked: Set<number> }
  | { step: 'problem'; problem: ScanProblem | 'nothing' | 'nothingInPdf' }

const MB = 1024 * 1024

const PROBLEMS: Record<ScanProblem | 'nothing' | 'nothingInPdf', MessageKey> = {
  tooBigPdf: 'scanTooBigPdf',
  tooBigImage: 'scanTooBigImage',
  hugeImage: 'scanHugeImage',
  encrypted: 'scanEncrypted',
  broken: 'scanBroken',
  heic: 'scanHeic',
  notSupported: 'scanNotSupported',
  failed: 'scanFailed',
  needsInternet: 'scanNeedsInternet',
  stalled: 'scanStalled',
  nothing: 'scanNothing',
  nothingInPdf: 'scanNothingInPdf',
}

function Result({ found, ticked, onToggle, describe }: {
  found: Found
  ticked: boolean
  onToggle(): void
  describe: ScanDialogProps['describe']
}) {
  const { t } = useI18n()
  const { item } = found
  const match = item.name === null ? null : describe(item)
  const sure = item.status === 'sure' && match
  return (
    <li className={`scan-item is-${item.status}`} data-testid="scan-item" data-status={item.status} data-name={item.name ?? ''} data-query={found.query} data-mg={item.ingredients.map((i) => i.mg).join('+')}>
      <label>
        <input type="checkbox" checked={ticked} onChange={onToggle} />
        <span className="scan-what">
          {/* what is not certain is headed by what was read, never by the guess */}
          <span className="scan-name" lang="en">
            {sure ? match.name : found.query}
          </span>
          {sure && (
            <span className="scan-contents">
              <Mixed text={match.contents} />
            </span>
          )}
          {item.status === 'confirm' && match && (
            <>
              <span className="scan-flag">{t('notConfirmed')}</span>
              <span className="scan-contents">
                <Mixed text={t('scanMightBe', { name: match.name, contents: match.contents })} />
              </span>
            </>
          )}
          {item.status === 'unknown' && <span className="scan-flag">{t('notIdentified')}</span>}
          <span className="scan-line">
            {t('scanLineRead')} <q lang="en">{found.line}</q>
          </span>
          {found.crop && <img className="scan-crop" src={found.crop} alt={t('scanCropAlt')} />}
        </span>
      </label>
    </li>
  )
}

export function ScanDialog({ identify, describe, onAdd, onClose }: ScanDialogProps) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const chooser = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const running = useRef<AbortController | null>(null)
  const last = useRef<File | null>(null)
  const [state, setState] = useState<State>({ step: 'choose' })
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches)

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
    return () => running.current?.abort()
  }, [])

  // what was focused has gone with the last step
  useEffect(() => heading.current?.focus(), [state.step])

  const start = async (file: File) => {
    const controller = new AbortController()
    running.current = controller
    last.current = file
    setState({ step: 'working', progress: { stage: 'opening', value: 0 } })
    try {
      const result = await readFile(file, {
        identify,
        signal: controller.signal,
        onProgress: (progress) => !controller.signal.aborted && setState({ step: 'working', progress }),
      })
      if (controller.signal.aborted) return
      if (result.found.length) {
        setState({ step: 'results', result, ticked: new Set(result.found.flatMap((f, i) => (f.ticked ? [i] : []))) })
      } else setState({ step: 'problem', problem: result.fromPicture ? 'nothing' : 'nothingInPdf' })
    } catch (e) {
      if (!controller.signal.aborted) setState({ step: 'problem', problem: e instanceof ScanError ? e.problem : 'failed' })
    }
  }

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) void start(file)
  }

  const cancel = () => {
    running.current?.abort()
    setState({ step: 'choose' })
  }

  const add = () => {
    if (state.step !== 'results') return
    onAdd(state.result.found.filter((_, i) => state.ticked.has(i)).map((f) => f.query))
    dialog.current?.close('added')
  }

  const toggle = (i: number) => {
    if (state.step !== 'results') return
    const ticked = new Set(state.ticked)
    if (!ticked.delete(i)) ticked.add(i)
    setState({ ...state, ticked })
  }

  const pickers = (
    <div className="scan-actions">
      {touch && (
        <button type="button" className="btn btn-primary" onClick={() => camera.current?.click()}>
          {t('scanCamera')}
        </button>
      )}
      <button type="button" className={touch ? 'btn' : 'btn btn-primary'} onClick={() => chooser.current?.click()}>
        {t('scanFile')}
      </button>
    </div>
  )

  const stage = state.step === 'working' ? state.progress : null

  return (
    <dialog
      ref={dialog}
      className="scan"
      aria-labelledby="scan-title"
      onClose={() => {
        running.current?.abort()
        onClose(dialog.current?.returnValue === 'added')
      }}
    >
      <div className="scan-head">
        <h2 id="scan-title" ref={heading} tabIndex={-1}>
          <Mixed text={t(state.step === 'results' ? 'scanTick' : 'scanOpen')} />
        </h2>
        <button type="button" className="btn btn-quiet" onClick={() => dialog.current?.close()}>
          {t('scanClose')}
        </button>
      </div>
      <input ref={chooser} type="file" accept="application/pdf,image/*" hidden onChange={onFile} data-testid="scan-file" />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={onFile} data-testid="scan-camera" />

      {state.step === 'choose' && (
        <>
          <p>
            <Mixed text={t('scanWhat')} />
          </p>
          <p className="scan-private">{t('scanPrivate')}</p>
          {pickers}
          <ul className="scan-small">
            <li>
              <Mixed text={t('scanDownload', { size: OCR_DOWNLOAD_MB })} />
            </li>
            <li>
              <Mixed text={t('scanLimits', { pdf: MAX_PDF_BYTES / MB, pages: MAX_PAGES, image: MAX_IMAGE_BYTES / MB })} />
            </li>
          </ul>
        </>
      )}

      {stage && (
        <>
          <p role="status">
            {t(`scanStage_${stage.stage}`)}
            {stage.pages && stage.pages > 1 ? ` ${t('scanPage', { page: stage.page!, pages: stage.pages })}` : ''}
          </p>
          <progress value={stage.value} max={1} aria-label={t('scanProgress')} />
          <p className="scan-private">{t('scanPrivate')}</p>
          <div className="scan-actions">
            <button type="button" className="btn" onClick={cancel}>
              {t('scanCancel')}
            </button>
          </div>
        </>
      )}

      {state.step === 'results' && (
        <>
          <p role="status">{state.result.found.length === 1 ? t('scanFoundOne') : t('scanFound', { count: state.result.found.length })}</p>
          <p>{t(state.result.fromPicture ? 'scanCheckPicture' : 'scanCheck')}</p>
          {state.result.pagesLeftOut > 0 && <p className="scan-flag">{t('scanPagesLeftOut', { pages: MAX_PAGES })}</p>}
          <ul className="scan-list">
            {state.result.found.map((f, i) => (
              <Result key={i} found={f} ticked={state.ticked.has(i)} onToggle={() => toggle(i)} describe={describe} />
            ))}
          </ul>
          <div className="scan-actions scan-bottom">
            <button type="button" className="btn btn-primary" disabled={!state.ticked.size} onClick={add}>
              {t('scanAdd', { count: state.ticked.size })}
            </button>
            <button type="button" className="btn" onClick={() => setState({ step: 'choose' })}>
              {t('scanAnother')}
            </button>
          </div>
        </>
      )}

      {state.step === 'problem' && (
        <>
          <p role="alert" className="scan-problem">
            <Mixed text={t(PROBLEMS[state.problem])} />
          </p>
          {pickers}
          <div className="scan-actions">
            {/* the same file again: these are failures that may pass */}
            {['failed', 'needsInternet', 'stalled'].includes(state.problem) && (
              <button type="button" className="btn" onClick={() => last.current && void start(last.current)}>
                {t('retry')}
              </button>
            )}
            <button type="button" className="btn" onClick={() => dialog.current?.close()}>
              {t('scanType')}
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}
