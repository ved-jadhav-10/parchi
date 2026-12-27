import { useState } from 'react'
import { useI18n } from '../../shared/i18n'
import type { Source } from '../../shared/types'
import type { AyurvedaView, Line } from './ayurveda'
import { ChemicalFormula } from './ChemicalFormula'

/** Long recipes show this many until asked. */
const SHOWN = 8

function Sources({ sources }: { sources: Source[] }) {
  const { t } = useI18n()
  return (
    <p className="comp-sources">
      {sources.map((s, i) => (
        <a key={s.url + i} href={s.url} target="_blank" rel="noopener noreferrer" title={s.label}>
          {sources.length > 1 ? t('sourceNumber', { n: i + 1 }) : t('source')}
          <span className="visually-hidden">
            : {s.label}. {t('newTab')}
          </span>
        </a>
      ))}
    </p>
  )
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <ul className="comp-lines">
      {lines.map((l, i) => (
        <li key={i}>
          <span className="comp-line-name">
            {l.name}
            {l.latin && (
              <i className="comp-latin" lang="la">
                {l.latin}
              </i>
            )}
          </span>
          {l.share != null && <span className="comp-line-value">{l.share}%</span>}
          {l.amount && <span className="comp-line-value">{l.amount}</span>}
        </li>
      ))}
    </ul>
  )
}

function Ingredients({ lines }: { lines: Line[] }) {
  const { t } = useI18n()
  const [all, setAll] = useState(false)
  return (
    <>
      <Lines lines={all ? lines : lines.slice(0, SHOWN)} />
      {lines.length > SHOWN && (
        <button type="button" className="btn comp-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('showFewer') : t('showAll', { count: lines.length })}
        </button>
      )}
    </>
  )
}

function Minerals({ lines }: { lines: Line[] }) {
  const { t } = useI18n()
  if (!lines.length) return null
  return (
    <div className="comp-minerals">
      <h4>{t('minerals')}</h4>
      <Lines lines={lines} />
    </div>
  )
}

export function AyurvedaComposition({ view }: { view: AyurvedaView }) {
  const { t } = useI18n()

  if (view.kind === 'herbs') {
    return (
      <div className="comp">
        {view.herbs.map((h) => (
          <div key={h.id} className="comp-herb">
            {view.herbs.length > 1 && <h4>{h.name}</h4>}
            <p className="comp-lead">{t('botanicalName')}</p>
            <p className="comp-main">
              <i lang="la">{h.latin}</i>
            </p>
            {h.part && <p className="comp-class">{t('partUsed', { part: h.part })}</p>}
            {h.compounds.length > 0 && (
              <>
                <h4>{t('activeCompounds')}</h4>
                <ul className="comp-compounds">
                  {h.compounds.map((c) => (
                    <li key={c.name}>
                      <span className="comp-compound" lang="en">
                        {c.name}
                      </span>
                      {c.formula && <ChemicalFormula formula={c.formula} />}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Sources sources={h.sources} />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="comp">
      {view.kind === 'product' && <p className="comp-class">{t('madeBy', { maker: view.maker })}</p>}
      <p className="comp-lead">{view.kind === 'product' && view.basis ? t('amountsBasis', { basis: view.basis }) : t('contains')}</p>
      {view.kind === 'product' && view.hasAmounts && !view.basis && <p className="comp-warn">{t('basisUnknown')}</p>}
      <Ingredients lines={view.ingredients} />
      <Minerals lines={view.minerals} />
      {view.mayBeMore && <p className="comp-warn">{t('listIncomplete')}</p>}
      {view.kind === 'formulation' && (
        <>
          {view.alcohol && <p className="comp-warn">{t('containsAlcohol')}</p>}
          {view.note && <p className="comp-note">{view.note}</p>}
          {view.batch.length > 0 && (
            <details className="comp-formula">
              <summary>{t('batchRecipe')}</summary>
              <p>{t('batchNotDose')}</p>
              <Lines lines={view.batch} />
            </details>
          )}
        </>
      )}
      <Sources sources={view.sources} />
    </div>
  )
}
