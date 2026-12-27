import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Localized } from '../../shared/types'
import { className, useI18n, type MessageKey } from '../../shared/i18n'
import { Mark } from '../../shared/ui/Mark'
import { Sources } from '../../shared/ui/Sources'
import { findingTexts } from './texts'
import type { CrossCheckData } from './types'
import { useCrossCheck } from './useCrossCheck'
import { isShown, togetherView, type Gap, type ListedItem, type Shown, type TogetherView } from './view'
import { Mixed } from '../../shared/ui/Mixed'
import './cross-check.css'

const DDINTER_URL = 'https://ddinter2.scbdd.com/'
const LICENCE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/'
/** A longer list of gaps starts closed. */
const OPEN_GAPS = 2

/** The names behind the ids and keys in a finding, as the user sees them. */
function useNames(entries: ListedItem[], data: CrossCheckData) {
  const { lang, t } = useI18n()
  const list = (names: string[]) =>
    names.length < 2 ? (names[0] ?? '') : t('listAnd', { a: names.slice(0, -1).join(', '), b: names[names.length - 1] })
  const ingredient = (id: string) => data.ingredients.ingredients[id]?.name ?? id.replace(/_/g, ' ')
  const herb = (id: string) =>
    (data.ayurveda?.herbs[id] as { name: { en: string; hi: string } } | undefined)?.name[lang] ?? id.replace(/_/g, ' ')
  const items = (keys: number[]) => keys.flatMap((k) => entries.find((e) => e.key === k)?.name ?? [])
  return { list, ingredient, herb, items }
}
type Names = ReturnType<typeof useNames>

/** The herb findings' advice, once for all of them. Where one asks about timing too, its wording covers the rest. */
function herbAdvice(list: Shown[], data: CrossCheckData): Localized[] {
  const all = list.flatMap((s) => (s.finding.code === 'herb_interaction' ? findingTexts(s.finding, data).advice : []))
  return all.length ? [all.reduce((a, b) => (b.en.length > a.en.length ? b : a))] : []
}

function HerbAdvice({ advice }: { advice: Localized[] }) {
  const { lang } = useI18n()
  return advice.map((a) => (
    <p key={a.en} className="xc-advice">
      {a[lang]}
    </p>
  ))
}

/** To the start of the list itself; focus alone may leave a tall list where it is. */
function goToList() {
  const list = document.getElementById('slip-list')
  list?.scrollIntoView()
  list?.focus({ preventScroll: true })
}

function FindingBody({ shown: { finding, keys }, data, names }: { shown: Shown; data: CrossCheckData; names: Names }) {
  const { lang, t } = useI18n()
  const { effects } = findingTexts(finding, data)
  const parts = [...finding.herbs.map(names.herb), ...finding.ingredients.map(names.ingredient)]
  return (
    <>
      <p className="xc-items">
        {names.items(keys).map((name, i) => (
          <Fragment key={i}>
            {i > 0 && ' + '}
            <span>
              <Mixed text={name} />
            </span>
          </Fragment>
        ))}
      </p>
      {finding.code !== 'duplicate_ingredient' && finding.code !== 'same_class' && <p className="xc-parts">
        <Mixed text={names.list(parts)} />
      </p>}

      {finding.code === 'duplicate_ingredient' && (
        <p>
          <Mixed text={t('xcDuplicate', { ingredient: parts[0] })} />
        </p>
      )}
      {finding.code === 'same_class' && (
        <p>
          <Mixed text={t('xcSameClass', { ingredients: names.list(parts), kind: className(lang, finding.classId) })} />
        </p>
      )}
      {finding.code === 'banned_combination' && (
        <>
          <p>{t(finding.certain ? 'xcBanned' : 'xcBannedMaybe')}</p>
          <p className="xc-quiet">{t('xcNotification', { ...finding.notification })}</p>
        </>
      )}
      {effects.map((e) => (
        <p key={e.en}>
          <Mixed text={e[lang]} />
        </p>
      ))}
      {finding.code === 'interaction' && finding.evidence === 'database' && (
        <p>{t(finding.severity === 'major' ? 'xcDatabaseMajor' : 'xcDatabaseModerate')}</p>
      )}
      {finding.code === 'interaction' && finding.classId && <p>{t('xcAlsoSameClass', { kind: className(lang, finding.classId) })}</p>}
      {finding.evidence === 'limited' && <p className="xc-quiet">{t('xcLimited')}</p>}
      {finding.code === 'herb_interaction' && finding.smallAmountPossible && <p className="xc-quiet">{t('xcSmallAmount')}</p>}
      <Sources sources={finding.sources} />
    </>
  )
}

function Findings({ list, level, data, names }: { list: Shown[]; level: 'important' | 'note'; data: CrossCheckData; names: Names }) {
  const { t } = useI18n()
  if (!list.length) return null
  return (
    <ul className="xc-list">
      {list.map((s) => (
        <li key={s.finding.id} className={`xc-finding is-${level}`}>
          <h4>
            <Mark shape={level === 'important' ? 'serious' : 'notice'} />
            {t(level === 'important' ? 'xcImportant' : 'xcNote')}
          </h4>
          <FindingBody shown={s} data={data} names={names} />
        </li>
      ))}
    </ul>
  )
}

function Gaps({ gaps, names, print }: { gaps: Gap[]; names: Names; print?: boolean }) {
  const { t } = useI18n()
  if (!gaps.length) return null
  const line = (gap: Gap) => {
    if (gap.code === 'database') return t('xcGapDatabase')
    if (gap.code === 'herb_pairs') return t('xcGapHerbPairs')
    const about =
      gap.code === 'herb_no_data'
        ? gap.ids.map(names.herb)
        : gap.code === 'ingredient_not_in_ddinter'
          ? gap.ids.map(names.ingredient)
          : names.items(gap.keys)
    return t(`xcGap_${gap.code}` as MessageKey, { names: about.join(', ') })
  }
  const list = (
    <ul className="xc-gaps">
      {gaps.map((g) => (
        <li key={g.code}>
          <Mixed text={line(g)} />
        </li>
      ))}
    </ul>
  )
  // on paper nothing is folded away
  if (print)
    return (
      <div className="xc-more">
        <h3>{t('xcGaps', { count: gaps.length })}</h3>
        {list}
      </div>
    )
  return (
    <details className="xc-more" open={gaps.length <= OPEN_GAPS}>
      <summary>{t('xcGaps', { count: gaps.length })}</summary>
      {list}
    </details>
  )
}

interface ResultProps {
  view: TogetherView
  data: CrossCheckData
  names: Names
  retry(): void
  print?: boolean
}

function Result({ view, data, names, retry, print }: ResultProps) {
  const { t } = useI18n()
  const open = [...view.important, ...view.notes]
  const all = [...open, ...view.moderate]
  const alone = all.length > 0 && all.every((s) => s.keys.length === 1)
  const openAdvice = herbAdvice(open, data)
  // a fuller line already on show is not repeated, or followed by a shorter one, among the folded findings
  const foldedAdvice = openAdvice.length ? herbAdvice(all, data).filter((a) => a.en.length > openAdvice[0].en.length) : herbAdvice(view.moderate, data)
  const moderate = (
    <>
      <ul className="xc-list">
        {view.moderate.map((s) => (
          <li key={s.finding.id} className="xc-finding">
            <FindingBody shown={s} data={data} names={names} />
          </li>
        ))}
      </ul>
      {open.length === 0 && <p className="xc-advice">{t('xcAdvice')}</p>}
      <HerbAdvice advice={foldedAdvice} />
    </>
  )
  const moderateTitle = view.moderate.length === 1 ? t('xcModerateOne') : t('xcModerate', { count: view.moderate.length })
  return (
    <>
      {view.status === 'incomplete' && (
        <div className="xc-problem">
          <p>{t('xcIncomplete')}</p>
          <ul>
            {view.unavailable.map((u) => (
              <li key={u}>{t(`xcMissing_${u}`)}</li>
            ))}
          </ul>
          <button type="button" className="btn" onClick={retry}>
            {t('retry')}
          </button>
        </div>
      )}
      <Findings list={view.important} level="important" data={data} names={names} />
      <Findings list={view.notes} level="note" data={data} names={names} />
      {view.status === 'nothing' && <p className="xc-status">{t('xcNothing')}</p>}
      {view.status === 'too_few' && <p className="xc-status">{t('xcTooFew')}</p>}
      {open.length > 0 && <p className="xc-advice">{t(alone ? 'xcAdviceOne' : 'xcAdvice')}</p>}
      <HerbAdvice advice={openAdvice} />
      {view.moderate.length > 0 &&
        (print ? (
          <div className="xc-more">
            <h3>{moderateTitle}</h3>
            {moderate}
          </div>
        ) : (
          <details className="xc-more">
            <summary>{moderateTitle}</summary>
            {moderate}
          </details>
        ))}
      {view.unconfirmed.length > 0 && <p className="xc-unchecked">
        <Mixed text={t('xcUnconfirmed', { names: names.items(view.unconfirmed).join(', ') })} />
      </p>}
      {view.unknown.length > 0 && <p className="xc-unchecked">
        <Mixed text={t('xcUnknown', { names: names.items(view.unknown).join(', ') })} />
      </p>}
      <Gaps gaps={view.gaps} names={names} print={print} />
      {view.usesDdi && (
        <p className="xc-credit">
          {t('xcCredit')}{' '}
          <a href={DDINTER_URL} target="_blank" rel="noopener noreferrer">
            DDInter 2.0
          </a>
          <a href={LICENCE_URL} target="_blank" rel="noopener noreferrer">
            {t('xcLicence')}
          </a>
        </p>
      )}
    </>
  )
}

const NO_DATA = { ingredients: { ingredients: {} } } as unknown as CrossCheckData

/**
 * The same result for the printed sheet, with nothing folded away. Checked as the list changes, so that it is ready
 * when the browser asks for the page.
 */
export function useTogetherPrint(entries: ListedItem[]): () => ReactNode {
  const { t } = useI18n()
  const { checked, pending } = useCrossCheck(entries)
  const outcome = checked?.outcome ?? null
  const view = outcome ? togetherView(outcome.result, checked!.items, entries) : null
  const names = useNames(entries, outcome?.data ?? NO_DATA)
  return () => (
    <section className="print-together">
      <h2>{t('xcTitle')}</h2>
      {pending ? (
        <p>{t('xcChecking')}</p>
      ) : !view ? (
        <p>{t('xcFailed')}</p>
      ) : (
        <Result view={view} data={outcome!.data} names={names} retry={() => {}} print />
      )}
    </section>
  )
}

/** What happens when the things on the list are taken together. */
export function CrossCheck({ entries }: { entries: ListedItem[] }) {
  const { t } = useI18n()
  const { checked, pending, retry } = useCrossCheck(entries)
  const outcome = checked?.outcome ?? null
  const view = outcome ? togetherView(outcome.result, checked!.items, entries) : null
  const names = useNames(entries, outcome?.data ?? NO_DATA)
  const shown = isShown(entries, view)

  const heading = useRef<HTMLHeadingElement>(null)
  const said = useRef('')
  const section = useRef<HTMLElement>(null)
  const [long, setLong] = useState(false)
  useEffect(() => {
    const part = section.current
    if (!part) return setLong(false)
    // most of a screen or more
    const measure = () => setLong(part.offsetHeight > window.innerHeight * 0.75)
    const watch = new ResizeObserver(measure)
    watch.observe(part)
    addEventListener('resize', measure)
    return () => {
      watch.disconnect()
      removeEventListener('resize', measure)
    }
  }, [shown])

  // Short, and only different when the result is: a screen reader is not read the whole list.
  // While a check runs the last words stay, so an unchanged result is not read out again.
  const announcement = pending
    ? said.current
    : !shown
      ? ''
      : !view
        ? t('xcFailed')
        : view.status === 'incomplete'
          ? t('xcIncomplete')
          : view.status
            ? t(view.status === 'nothing' ? 'xcNothing' : 'xcTooFew')
            : t('xcAnnounce', { important: view.important.length, other: view.notes.length + view.moderate.length })

  said.current = announcement

  // The button goes away while the check runs again, so keyboard users are put on the heading.
  const again = () => {
    heading.current?.focus()
    retry()
  }

  return (
    <>
      <p className="visually-hidden" aria-live="polite" data-testid="together-announcement">
        {announcement}
      </p>
      {shown && (
        <section ref={section} className="xc" aria-labelledby="xc-title" aria-busy={pending}>
          <h3 id="xc-title" ref={heading} tabIndex={-1}>{t('xcTitle')}</h3>
          {long && (
            <button type="button" className="btn btn-quiet xc-skip" onClick={goToList}>
              {t('goToList')}
            </button>
          )}
          {pending && <p className="xc-status">{t('xcChecking')}</p>}
          {!pending && checked && !outcome && (
            <div className="xc-problem">
              <p>{t('xcFailed')}</p>
              <button type="button" className="btn" onClick={again}>
                {t('retry')}
              </button>
            </div>
          )}
          {view && (
            // while a new check runs, what was already found stays, but not "nothing found"
            <Result view={pending ? { ...view, status: null } : view} data={outcome!.data} names={names} retry={again} />
          )}
        </section>
      )}
    </>
  )
}
