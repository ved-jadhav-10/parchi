import { useEffect, useRef } from 'react'
import { useI18n } from '../../shared/i18n'
import { Combobox } from './Combobox'
import { ItemCard } from './ItemCard'
import { useMyList } from './useMyList'
import './my-list.css'

/** Two single medicines and one combination. */
const EXAMPLES = ['Dolo 650', 'Combiflam', 'Pan 40']

export function MyList() {
  const { t } = useI18n()
  const { state, dispatch, load, reference, retry, submit, pick, choose } = useMyList()
  const { entries, removed, notice } = state
  const undoButton = useRef<HTMLButtonElement>(null)

  // The control that was used has gone; put keyboard users somewhere sensible.
  useEffect(() => {
    if (!notice) return
    if (notice.type === 'removed') undoButton.current?.focus()
    else if (notice.type === 'confirmed') document.getElementById(`item-${notice.key}`)?.focus()
  }, [notice])

  const undoRow = removed && (
    <li key="undo" className="undo">
      <span>{t('removed', { name: removed.entry.item?.name ?? removed.entry.raw })}</span>
      <button ref={undoButton} type="button" className="btn" onClick={() => dispatch({ type: 'undo' })}>
        {t('undo')}
      </button>
    </li>
  )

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

  return (
    <div className="my-list">
      <div className="ask-column">
        <h1>{t('heading')}</h1>
        <p className="intro">{t('intro')}</p>
        <Combobox reference={reference} onSubmit={submit} onPick={pick} />
        {load === 'loading' && (
          <p className="load-state" role="status">
            {t('preparing')}
          </p>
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
          {notice && notice.type !== 'removed' ? <span key={notice.seq}>{t(notice.type, { name: notice.name })}</span> : ''}
        </p>
      </div>

      <section className="slip" aria-labelledby="slip-title">
        <div className="slip-paper">
          <div className="slip-head">
            <h2 id="slip-title">{t('slipTitle')}</h2>
            {entries.length > 0 && (
              <p>{entries.length === 1 ? t('slipCountOne') : t('slipCount', { count: entries.length })}</p>
            )}
          </div>
          {entries.length === 0 && !removed ? (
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
            <ul className="items">{rows}</ul>
          )}
        </div>
        <div className="slip-tear" aria-hidden="true" />
      </section>
    </div>
  )
}
