import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../../shared/i18n'
import type { IdentifiedItem } from '../../shared/types'
import { ayurvedicName } from '../composition'
import { CrossCheck } from '../cross-check'
import { ScanButton } from '../scan'
import { Mixed } from '../../shared/ui/Mixed'
import { getMatcher } from './client'
import { Combobox } from './Combobox'
import { describeChoice } from './describe'
import { ItemCard } from './ItemCard'
import { PrintSheet } from './PrintSheet'
import { SaveControl } from './SaveControl'
import type { Entry } from './state'
import { useMyList } from './useMyList'
import { usePrinting } from './usePrinting'
import './my-list.css'

/** A single medicine, a combination and an Ayurvedic preparation. */
const EXAMPLES = ['Dolo 650', 'Combiflam', 'Triphala']

/** `active` is false while another page is shown; the list stays as it is, and is not what gets printed. */
export function MyList({ active }: { active: boolean }) {
  const { lang, t } = useI18n()
  const { state, dispatch, load, reference, retry, submit, pick, choose, saving } = useMyList()
  const { entries, removed, cleared, notice } = state
  const printing = usePrinting() && active
  const nameOf = (entry: Entry) =>
    entry.item?.name ? ayurvedicName(lang, { ...entry.item, name: entry.item.name }, reference?.ayurveda ?? null) : entry.raw
  const announced = notice && entries.find((e) => e.key === notice.key)
  const undoButton = useRef<HTMLButtonElement>(null)

  // A pasted or scanned list is announced once, when all of it has been looked up, not name by name.
  const waiting = entries.filter((e) => !e.item && !e.saved).map((e) => e.key)
  const [batch, setBatch] = useState<{ keys: number[]; seq: number | null }>({ keys: [], seq: null })
  if (waiting.some((key) => !batch.keys.includes(key))) {
    setBatch({ keys: [...(batch.seq === null ? batch.keys : []), ...waiting.filter((k) => batch.seq !== null || !batch.keys.includes(k))], seq: null })
  } else if (!waiting.length && batch.keys.length && batch.seq === null && notice) {
    setBatch({ ...batch, seq: notice.seq })
  }
  const added = entries.filter((e) => batch.keys.includes(e.key))
  const several = batch.keys.length > 1 && batch.seq === notice?.seq
  const unsure = added.filter((e) => e.item?.status !== 'sure').length

  // The control that was used has gone; put keyboard users somewhere sensible.
  useEffect(() => {
    if (!notice) return
    if (notice.type === 'removed' || notice.type === 'cleared') undoButton.current?.focus()
    else if (notice.type === 'restored') document.getElementById('slip-title')?.focus()
    else if (notice.type === 'confirmed') document.getElementById(`item-${notice.key}`)?.focus()
  }, [notice])

  const identify = useCallback((text: string) => getMatcher().identify(text), [])
  const describeScanned = (item: IdentifiedItem) => {
    const named = { ...item, name: item.name! }
    return {
      name: ayurvedicName(lang, named, reference?.ayurveda ?? null),
      contents: reference ? describeChoice(lang, named, reference) : '',
    }
  }
  const addScanned = (queries: string[]) => {
    submit(queries.join('\n'))
    // the dialog has gone; go to where the items are
    requestAnimationFrame(() => document.getElementById('slip-title')?.focus())
  }

  const undoRow = removed && (
    <li key="undo" className="undo">
      <span>
        <Mixed text={t('removed', { name: nameOf(removed.entry) })} />
      </span>
      <button ref={undoButton} type="button" className="btn" onClick={() => dispatch({ type: 'undo' })}>
        {t('undo')}
      </button>
    </li>
  )

  const listed = entries.map((e) => ({ key: e.key, item: e.item, name: nameOf(e) }))

  const rows = entries.map((entry) => (
    <ItemCard
      key={entry.key}
      entry={entry}
      reference={reference}
      onConfirm={() => dispatch({ type: 'confirm', key: entry.key })}
      onChoose={(choice) => choose(entry.key, entry.raw, choice)}
      onReject={() => dispatch({ type: 'reject', key: entry.key })}
      onRemove={() => dispatch({ type: 'remove', key: entry.key })}
    />
  ))
  if (removed && undoRow) rows.splice(removed.index, 0, undoRow)
  if (cleared) {
    rows.unshift(
      <li key="cleared" className="undo">
        <span>{t('cleared')}</span>
        <button ref={undoButton} type="button" className="btn" onClick={() => dispatch({ type: 'undo' })}>
          {t('undo')}
        </button>
      </li>,
    )
  }

  return (
    <div className="my-list">
      <div className="ask-column">
        <h1 tabIndex={-1}>{t('heading')}</h1>
        <p className="intro">{t('intro')}</p>
        <Combobox reference={reference} onSubmit={submit} onPick={pick} />
        <ScanButton identify={identify} describe={describeScanned} onAdd={addScanned} />
        {load === 'loading' && (
          <p className="load-state" role="status">
            {t('preparing')}
          </p>
        )}
        {load === 'ready' && reference && !reference.ayurveda && (
          <div className="quiet-problem" role="status">
            <p>{t('ayurvedaFailed')}</p>
            <button type="button" className="btn" onClick={retry}>
              {t('retry')}
            </button>
          </div>
        )}
        {load === 'error' && (
          <div className="load-error" role="alert">
            <p>{t('loadFailed')}</p>
            <button type="button" className="btn" onClick={retry}>
              {t('retry')}
            </button>
          </div>
        )}
        <p className={notice?.type === 'duplicate' ? 'announce' : 'visually-hidden'} role="status">
          {waiting.length || !notice || notice.type === 'removed' ? (
            ''
          ) : (
            <span key={notice.seq}>
              <Mixed
                text={
                  several
                    ? t('addedMany', { count: added.length }) + (unsure ? ` ${t('addedToCheck', { count: unsure })}` : '')
                    : t(notice.type, { name: announced ? nameOf(announced) : notice.name })
                }
              />
            </span>
          )}
        </p>
      </div>

      <section className="slip" aria-labelledby="slip-title">
        <div className="slip-paper">
          <div className="slip-head">
            <h2 id="slip-title" tabIndex={-1}>{t('slipTitle')}</h2>
            {entries.length > 0 && (
              <p>{entries.length === 1 ? t('slipCountOne') : t('slipCount', { count: entries.length })}</p>
            )}
          </div>
          <CrossCheck entries={listed} />
          {entries.length === 0 && !removed && !cleared ? (
            <div className="empty">
              <p>{t('slipEmpty')}</p>
              <ul>
                {EXAMPLES.map((name) => (
                  <li key={name}>
                    <button type="button" className="btn example" onClick={() => submit(name)} aria-label={t('tryExample', { name })}>
                      <span lang="en">{name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ul id="slip-list" tabIndex={-1} aria-labelledby="slip-title" className="items">
              {rows}
            </ul>
          )}
        </div>
        <div className="slip-tear" aria-hidden="true" />
        <div className="slip-tools">
          {entries.length > 0 && (
            <div className="slip-actions">
              <button type="button" className="btn" onClick={() => window.print()}>
                {t('printList')}
              </button>
              <button type="button" className="btn" onClick={() => dispatch({ type: 'clear' })}>
                {t('clearList')}
              </button>
            </div>
          )}
          <SaveControl saving={saving} />
        </div>
      </section>
      <PrintSheet printing={printing} entries={entries} listed={listed} reference={reference} />
    </div>
  )
}
