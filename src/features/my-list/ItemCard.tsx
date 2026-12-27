import { useState } from 'react'
import { formName, noteText, useI18n } from '../../shared/i18n'
import type { IdentifiedItem } from '../../shared/types'
import { Composition, shortComposition, type Reference } from '../composition'
import { displayName, strengthChoice, type Choice, type Entry } from './state'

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
        <li key={`${c.name}|${c.form}`}>
          <button type="button" className="choice" onClick={() => onChoose(c)}>
            <span className="combo-name">
              <span lang="en">{c.name}</span>
              {c.form && <span className="combo-form">{formName(lang, c.form)}</span>}
            </span>
            <span className="combo-comp">{shortComposition(lang, c.ingredients, c.form, reference.ingredients)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function TypeIngredients() {
  const { t } = useI18n()
  return (
    <p>
      {t('notIdentifiedHelp')}{' '}
      <span className="example-text" lang="en">
        Paracetamol 500 + Caffeine 65
      </span>
    </p>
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
  const [open, setOpen] = useState(false)
  const strengths = strengthChoice(item)
  const others = strengths ? strengths.others : item.candidates
  const described = shortComposition(lang, item.ingredients, item.form, reference.ingredients)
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
                  <span lang="en">{item.name}</span>
                  {item.form && <span className="combo-form">{formName(lang, item.form)}</span>}
                  <span className="choice-tag">{t('mostCommon')}</span>
                </span>
                <span className="combo-comp">{described}</span>
              </button>
            </li>
          </ul>
          <Candidates choices={strengths.strengths} reference={reference} onChoose={onChoose} />
          {no}
        </>
      ) : (
        <>
          <p className="ask-what">
            <strong lang="en">{item.name}</strong>
            {item.form && <span className="combo-form"> {formName(lang, item.form)}</span>}
            <span className="combo-comp">{described}</span>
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
  const name = displayName(entry)
  const strengths = item ? strengthChoice(item) : null
  // Said elsewhere in the card, so not repeated as notes.
  const elsewhere = new Set(['incomplete_composition', 'not_identified', 'read_as_maybe_missing'])
  if (strengths) for (const code of ['strength_assumed', 'strength_variants']) elsewhere.add(code)
  const notes = (item?.notes ?? [])
    .filter((n) => !elsewhere.has(n.code))
    .map((n) => noteText(lang, n))
    .filter((s): s is string => s !== null)
  const status = item?.status
  const maybeMissing = item?.notes.some((n) => n.code === 'read_as_maybe_missing')

  return (
    <li className={`item is-${status ?? 'pending'}`} data-testid="item">
      <div className="item-head">
        <div className="item-title">
          <h3 id={`item-${entry.key}`} tabIndex={-1} lang={item?.name ? 'en' : undefined}>
            {name}
          </h3>
          {item?.form && item.form !== 'tablet' && item.form !== 'capsule' && <p className="item-form">{formName(lang, item.form)}</p>}
        </div>
        <button type="button" className="btn btn-quiet" onClick={onRemove} aria-label={t('removeName', { name })}>
          {t('remove')}
        </button>
      </div>
      {(!item || !reference) && <p className="item-pending">{t('lookingUp')}</p>}

      {item && reference && (
        <>
          {status === 'confirm' && <p className="item-flag">{t('notConfirmed')}</p>}
          {status === 'unknown' && !entry.rejected && (
            <>
              <p className="item-flag">{t(maybeMissing ? 'noName' : 'notIdentified')}</p>
              <TypeIngredients />
              <p className="item-note">{t('newerBrands')}</p>
            </>
          )}
          {entry.rejected && (
            <>
              <p className="item-note">{t('notIdentified')}</p>
              <TypeIngredients />
            </>
          )}
          {notes.map((n) => (
            <p key={n} className="item-note">
              {n}
            </p>
          ))}
          {status === 'confirm' && (
            <Confirm item={item} reference={reference} id={entry.key} onConfirm={onConfirm} onChoose={onChoose} onReject={onReject} />
          )}
          {status === 'unknown' && item.candidates.length > 0 && (
            <div className="similar">
              <p className="ask-more">{t(maybeMissing ? 'similarNames' : 'didYouMean')}</p>
              <Candidates choices={item.candidates} reference={reference} onChoose={onChoose} />
            </div>
          )}
          {status === 'sure' && <Composition item={item} reference={reference} />}
        </>
      )}
    </li>
  )
}
