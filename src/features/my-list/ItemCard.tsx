import { useState } from 'react'
import { formName, noteText, useI18n } from '../../shared/i18n'
import type { MessageKey } from '../../shared/i18n'
import type { IdentifiedItem } from '../../shared/types'
import { ayurvedicName, Composition, isAyurvedic, latinName, sharedPlantName, type Reference } from '../composition'
import { SideEffects, Warnings } from '../side-effects'
import { describeChoice } from './describe'
import { Mixed } from '../../shared/ui/Mixed'
import { displayName, sameAs, strengthChoice, type Choice, type Entry } from './state'

interface Props {
  entry: Entry
  reference: Reference | null
  onConfirm(): void
  onChoose(choice: Choice): void
  onReject(): void
  onRemove(): void
}

interface CandidatesProps {
  choices: Choice[]
  reference: Reference
  onChoose(c: Choice): void
}

function Candidates({ choices, reference, onChoose }: CandidatesProps) {
  const { lang } = useI18n()
  return (
    <ul className="choices">
      {choices.map((c) => (
        <li key={`${c.name}|${c.form}|${c.ayurveda_id}`}>
          <button type="button" className="choice" onClick={() => onChoose(c)}>
            <span className="combo-name">
              <span>
                <Mixed text={ayurvedicName(lang, c, reference.ayurveda ?? null)} />
              </span>
              {c.form && <span className="combo-form">{formName(lang, c.form)}</span>}
            </span>
            <span className="combo-comp">
              <Mixed text={describeChoice(lang, c, reference)} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function TypeIngredients({ herbal = false }: { herbal?: boolean }) {
  const { t } = useI18n()
  return (
    <p>
      {t(herbal ? 'addHerbsHelp' : 'notIdentifiedHelp')}{' '}
      <span className="example-text" lang="en">
        {herbal ? 'Ashwagandha' : 'Paracetamol 500 + Caffeine 65'}
      </span>
    </p>
  )
}

interface WhichPlantProps {
  item: IdentifiedItem
  reference: Reference
  id: number
  onChoose(choice: Choice): void
  onReject(): void
}

/** One name used for more than one plant: there is nothing to say yes to until the plant is known. */
function WhichPlant({ item, reference, id, onChoose, onReject }: WhichPlantProps) {
  const { lang, t } = useI18n()
  const data = reference.ayurveda!
  const shared = sharedPlantName({ ...item, name: item.name! }, data)!
  return (
    <div className="ask" role="group" aria-labelledby={`ask-${id}`}>
      <p id={`ask-${id}`} className="ask-title">
        {t('whichPlant')}
      </p>
      <p>
        <Mixed text={shared.note[lang]} />
      </p>
      <ul className="choices">
        {item.candidates.map((c) => (
          <li key={`${c.name}|${c.ayurveda_id}`}>
            <button type="button" className="choice" onClick={() => onChoose(c)}>
              {c.kind === 'herb' ? (
                <>
                  <i className="plant" lang="la">
                    {latinName(c, data)}
                  </i>
                  {c.ayurveda_id && <span className="combo-comp">{ayurvedicName(lang, c, data)}</span>}
                </>
              ) : (
                <>
                  <span className="combo-name">{c.name}</span>
                  <span className="combo-comp">{describeChoice(lang, c, reference)}</span>
                </>
              )}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn" onClick={onReject}>
        {t('noneOfThese')}
      </button>
    </div>
  )
}

interface ConfirmProps {
  item: IdentifiedItem
  reference: Reference
  id: number
  onConfirm(): void
  onChoose(choice: Choice): void
  onReject(): void
}

/** The question for an unconfirmed item. Other names stay closed until the user says this is not it. */
function Confirm({ item, reference, id, onConfirm, onChoose, onReject }: ConfirmProps) {
  const { lang, t } = useI18n()
  // Where the same name is two things, both have to be seen to choose.
  const [open, setOpen] = useState(() => item.notes.some((n) => n.code === 'also_a_medicine'))
  const strengths = strengthChoice(item)
  const others = strengths ? strengths.others : item.candidates.filter((c) => !sameAs(item, c))
  const self = { ...item, name: item.name! }
  const name = ayurvedicName(lang, self, reference.ayurveda ?? null)
  const described = describeChoice(lang, self, reference)
  const form = item.form && <span className="combo-form"> {formName(lang, item.form)}</span>
  const no = (
    <button
      type="button"
      className="btn ask-no"
      aria-expanded={others.length ? open : undefined}
      // with nothing else to offer, "no" is the whole answer
      onClick={() => (others.length ? setOpen(!open) : onReject())}
    >
      {t('somethingElse')}
    </button>
  )

  return (
    <div className="ask" role="group" aria-labelledby={`ask-${id}`}>
      <p id={`ask-${id}`} className="ask-title">
        {t(strengths ? 'whichStrength' : 'isThisIt')}
      </p>
      {strengths ? (
        <>
          <p>{t('checkPackStrength')}</p>
          <ul className="choices">
            <li>
              <button type="button" className="choice" onClick={onConfirm}>
                <span className="combo-name">
                  <span>
                    <Mixed text={name} />
                  </span>
                  {form}
                </span>
                <span className="combo-comp">
                  <Mixed text={described} />
                </span>
              </button>
            </li>
          </ul>
          <Candidates choices={strengths.strengths} reference={reference} onChoose={onChoose} />
          {no}
        </>
      ) : (
        <>
          <p className="ask-what">
            <strong>
              <Mixed text={name} />
            </strong>
            {form}
            <span className="combo-comp">
              <Mixed text={described} />
            </span>
          </p>
          <button type="button" className="btn btn-primary ask-yes" onClick={onConfirm}>
            {t('yesThis')}
          </button>
          {no}
        </>
      )}
      {open && others.length > 0 && (
        <div className="ask-others">
          <p className="ask-more">{t('otherNames')}</p>
          <Candidates choices={others} reference={reference} onChoose={onChoose} />
          <button type="button" className="btn" onClick={onReject}>
            {t('noneOfThese')}
          </button>
        </div>
      )}
    </div>
  )
}

export function ItemCard({ entry, reference, onConfirm, onChoose, onReject, onRemove }: Props) {
  const { lang, t } = useI18n()
  const { item } = entry
  const data = reference?.ayurveda ?? null
  const named = item?.name ? { ...item, name: item.name } : null
  const name = named ? ayurvedicName(lang, named, data) : displayName(entry)
  const shared = !!named && !!data && named.status === 'confirm' && sharedPlantName(named, data) !== null
  const kindLabel = item && isAyurvedic(item.kind) && !shared ? t(`kind_${item.kind}` as MessageKey) : null
  const form = item?.form && item.form !== 'tablet' && item.form !== 'capsule' ? formName(lang, item.form) : null
  const herbalUnknown = !!item?.notes.some((n) => n.code === 'ayurvedic_not_found')
  const strengths = item ? strengthChoice(item) : null
  // Said elsewhere in the card, so not repeated as notes.
  const elsewhere = new Set([
    'incomplete_composition', 'not_identified', 'read_as_maybe_missing', 'ambiguous_name', 'ayurvedic_not_found',
  ])
  if (strengths) for (const code of ['strength_assumed', 'strength_variants']) elsewhere.add(code)
  // an unknown item lists the look-alikes with their contents just below
  if (item?.status === 'unknown') elsewhere.add('look_alike')
  const notes = (item?.notes ?? [])
    .filter((n) => !elsewhere.has(n.code))
    .flatMap((n) => {
      // herbs have names in Hindi too
      const local = n.params?.name && named && isAyurvedic(named.kind) && n.code !== 'also_a_medicine' ? { ...n, params: { ...n.params, name } } : n
      const text = noteText(lang, local)
      const warns = n.code === 'herb_known_product_unknown' || n.code === 'variant_not_listed'
      return text === null ? [] : [{ text, warns }]
    })
  const status = item?.status
  const maybeMissing = item?.notes.some((n) => n.code === 'read_as_maybe_missing')

  return (
    <li className={`item is-${status ?? 'pending'}`} data-testid="item">
      <div className="item-head">
        <div className="item-title">
          <h3 id={`item-${entry.key}`} tabIndex={-1} lang={item?.name && !isAyurvedic(item.kind) ? 'en' : undefined}>
            {item?.name && !isAyurvedic(item.kind) ? name : <Mixed text={name} />}
          </h3>
          {(kindLabel || form) && <p className="item-form">{[kindLabel, form].filter(Boolean).join(', ')}</p>}
        </div>
        <button type="button" className="btn btn-quiet" onClick={onRemove} aria-label={t('removeName', { name })}>
          {t('remove')}
        </button>
      </div>
      {item?.status === 'sure' && reference && <Warnings item={item} reference={reference} />}
      {(!item || !reference) && <p className="item-pending">{t('lookingUp')}</p>}

      {item && reference && (
        <>
          {status === 'confirm' && <p className="item-flag">{t('notConfirmed')}</p>}
          {status === 'unknown' && !entry.rejected && (
            <>
              <p className="item-flag">{t(maybeMissing ? 'noName' : herbalUnknown ? 'herbalNotFound' : 'notIdentified')}</p>
              <TypeIngredients herbal={herbalUnknown} />
              {!herbalUnknown && <p className="item-note">{t('newerBrands')}</p>}
            </>
          )}
          {entry.rejected && (
            <>
              <p className="item-note">{t('notIdentified')}</p>
              <TypeIngredients />
            </>
          )}
          {notes.map((n) => (
            <p key={n.text} className={n.warns ? 'item-warn' : 'item-note'}>
              <Mixed text={n.text} />
            </p>
          ))}
          {status === 'confirm' &&
            (shared ? (
              <WhichPlant item={item} reference={reference} id={entry.key} onChoose={onChoose} onReject={onReject} />
            ) : (
              <Confirm item={item} reference={reference} id={entry.key} onConfirm={onConfirm} onChoose={onChoose} onReject={onReject} />
            ))}
          {status === 'unknown' && item.candidates.length > 0 && (
            <div className="similar">
              <p className="ask-more">{t(maybeMissing ? 'similarNames' : 'didYouMean')}</p>
              <Candidates choices={item.candidates} reference={reference} onChoose={onChoose} />
            </div>
          )}
          {status === 'sure' && (
            <>
              <Composition item={item} reference={reference} />
              <SideEffects item={item} reference={reference} />
            </>
          )}
        </>
      )}
    </li>
  )
}
