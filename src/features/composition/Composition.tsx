import { className, useI18n } from '../../shared/i18n'
import type { IdentifiedItem } from '../../shared/types'
import { ayurvedaView, isAyurvedic } from './ayurveda'
import { AyurvedaComposition } from './AyurvedaComposition'
import { ChemicalFormula } from './ChemicalFormula'
import { strengthText } from './summary'
import { compositionView, type Formula, type Reference } from './view'
import './composition.css'

const LEAD = { tablet: 'inEachTablet', capsule: 'inEachCapsule', inhalation_capsule: 'inEachInhalerCapsule' } as const

function FormulaLine({ formula }: { formula: Formula }) {
  const { t } = useI18n()
  if (formula.kind !== 'formula') {
    const key = formula.kind === 'mixture' ? 'formulaMixture' : formula.kind === 'biologic' ? 'formulaBiologic' : 'formulaMissing'
    return <p className="comp-note">{t(key)}</p>
  }
  return (
    <details className="comp-formula">
      <summary>
        <span>
          {t('formula')} <ChemicalFormula formula={formula.formula} />
        </span>
      </summary>
      <p>{t('molecularWeight', { weight: formula.weight })}</p>
    </details>
  )
}

export function Composition({ item, reference }: { item: IdentifiedItem; reference: Reference }) {
  const { lang, t } = useI18n()
  if (isAyurvedic(item.kind)) {
    const herbal = reference.ayurveda && ayurvedaView(lang, item, reference.ayurveda)
    return herbal ? <AyurvedaComposition view={herbal} /> : <p className="comp-note">{t('noIngredients')}</p>
  }
  const view = compositionView(item, reference)
  if (!view.rows.length) return <p className="comp-note">{t('noIngredients')}</p>
  return (
    <div className="comp">
      {view.unit === 'inhalation_capsule' && <p className="comp-warn">{t('inhalerCapsuleUse')}</p>}
      <p className="comp-lead">{t(view.unit ? LEAD[view.unit] : 'contains')}</p>
      <ul>
        {view.rows.map((row) => (
          <li key={row.id}>
            <p className="comp-main">
              <span className="comp-name" lang="en">
                {row.name}
              </span>{' '}
              <span className={row.strength.kind === 'unknown' ? 'comp-strength is-unknown' : 'comp-strength'}>
                {strengthText(lang, row.strength)}
              </span>
            </p>
            {row.classes.length > 0 && <p className="comp-class">{row.classes.map((c) => className(lang, c)).join(', ')}</p>}
            <FormulaLine formula={row.formula} />
          </li>
        ))}
      </ul>
      {view.volumeAssumed && <p className="comp-warn">{t('volumeAssumed')}</p>}
      {view.mayBeMore && <p className="comp-warn">{t('mayBeMore')}</p>}
    </div>
  )
}
