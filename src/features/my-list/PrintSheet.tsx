import { createPortal } from 'react-dom'
import { formName, noteText, useI18n } from '../../shared/i18n'
import type { IdentifiedItem, Lang } from '../../shared/types'
import { ayurvedaView, ayurvedicName, compositionView, isAyurvedic, strengthText, type Reference } from '../composition'
import { useTogetherPrint, type ListedItem } from '../cross-check'
import { useHazards } from '../side-effects'
import type { Entry } from './state'
import { Mixed } from '../../shared/ui/Mixed'
import './print.css'

/** Everything in one item, in as few lines as it takes. */
function Contents({ item, reference }: { item: IdentifiedItem; reference: Reference }) {
  const { lang, t } = useI18n()
  if (!isAyurvedic(item.kind)) {
    const view = compositionView(item, reference)
    if (!view.rows.length) return <p>{t('noIngredients')}</p>
    return (
      <>
        {view.unit === 'inhalation_capsule' && <p>{t('inhalerCapsuleUse')}</p>}
        <p>
          <Mixed text={view.rows.map((r) => `${r.name} ${strengthText(lang, r.strength)}`).join(' + ')} />
        </p>
        {view.volumeAssumed && <p>{t('volumeAssumed')}</p>}
        {view.mayBeMore && <p>{t('mayBeMore')}</p>}
      </>
    )
  }
  const view = reference.ayurveda && ayurvedaView(lang, item, reference.ayurveda)
  if (!view) return <p>{t('noIngredients')}</p>
  if (view.kind === 'herbs') return (
      <p>
        <Mixed text={view.herbs.map((h) => `${h.name} (${h.latin})`).join(', ')} />
      </p>
    )
  const lines = [...view.ingredients, ...view.minerals]
    .map((l) => [l.name, l.share != null ? `${l.share}%` : '', l.amount].filter(Boolean).join(' '))
    .join(', ')
  return (
    <>
      {view.kind === 'product' && (
        <p>
          <Mixed text={t('madeBy', { maker: view.maker })} />
        </p>
      )}
      <p>
        <Mixed text={(view.kind === 'product' && view.basis ? `${t('amountsBasis', { basis: view.basis })}: ` : '') + lines} />
      </p>
      {view.mayBeMore && <p>{t('listIncomplete')}</p>}
      {view.kind === 'formulation' && view.alcohol && <p>{t('containsAlcohol')}</p>}
    </>
  )
}

const today = (lang: Lang) => new Date().toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

interface Props {
  printing: boolean
  entries: Entry[]
  listed: ListedItem[]
  reference: Reference | null
}

/** What gets printed, to hand to a doctor. Side effect lists are left out to keep it short. */
export function PrintSheet({ printing, entries, listed, reference }: Props) {
  const { lang, t } = useI18n()
  const hazards = useHazards(reference?.ayurveda ?? null, entries.some((e) => e.item && isAyurvedic(e.item.kind)))
  const together = useTogetherPrint(listed)
  const show = printing && entries.length > 0
  const sheet = show && (
    <div className="print-sheet">
      <header>
        <h1>
          <Mixed text={t('printTitle')} />
        </h1>
        <p>{t('printDate', { date: today(lang) })}</p>
        <p className="print-blanks">
          <span>{t('printName')}</span>
          <span>{t('printDoctor')}</span>
        </p>
      </header>
      <ol className="print-items">
        {entries.map((entry, i) => {
          const { item } = entry
          const name = listed[i].name
          const sure = item?.status === 'sure' && !!reference
          const form = item?.form ? formName(lang, item.form) : ''
          const note = item?.notes.find((n) => n.code === 'saved_changed')
          return (
            <li key={entry.key}>
              {/* what is not certain is headed by what was typed, never by the guess */}
              <h2>
                <Mixed text={sure ? name : entry.raw} />
                {sure && form && <span> ({form})</span>}
              </h2>
              {sure ? (
                <>
                  <Contents item={item} reference={reference} />
                  {hazards(item).map((h) => (
                    <p key={h.id} className="print-flag">
                      {t('fxNotice')}: <Mixed text={h.text} />
                    </p>
                  ))}
                </>
              ) : !item || !reference ? (
                <p className="print-flag">{t('lookingUp')}</p>
              ) : item.status === 'confirm' && item.name ? (
                <>
                  <p className="print-flag">{t('notConfirmed')}</p>
                  <p>
                    <Mixed text={t('printMightBe', { name: ayurvedicName(lang, { ...item, name: item.name }, reference.ayurveda ?? null) })} />
                  </p>
                  {note && (
                    <p>
                      <Mixed text={noteText(lang, note) ?? ''} />
                    </p>
                  )}
                </>
              ) : (
                <p className="print-flag">{t('notIdentified')}</p>
              )}
            </li>
          )
        })}
      </ol>
      {together()}
      <p className="print-quiet">{t('printNoSideEffects')}</p>
      <footer>
        <p>{t('footer')}</p>
      </footer>
    </div>
  )
  return sheet ? createPortal(sheet, document.body) : null
}
