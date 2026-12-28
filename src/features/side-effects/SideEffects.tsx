import { useState, type ReactNode } from 'react'
import { useI18n } from '../../shared/i18n'
import type { IdentifiedItem } from '../../shared/types'
import { Mark } from '../../shared/ui/Mark'
import { Sources } from '../../shared/ui/Sources'
import { ayurvedicName, ingredientName, isAyurvedic, type Reference } from '../composition'
import { useSideEffects } from './useSideEffects'
import { herbalView, medicineView, type Effect, type HerbGroup, type Notice, type SideEffectsView } from './view'
import { Mixed } from '../../shared/ui/Mixed'
import './side-effects.css'

/** Names shown before "and N more". */
const NAMED = 3

type Of<K extends SideEffectsView['kind']> = Extract<SideEffectsView, { kind: K }>

/** An effect, with which ingredients report it and how good the evidence is on their own lines. */
function EffectText({ effect, markLimited = true }: { effect: Effect; markLimited?: boolean }) {
  const { t } = useI18n()
  return (
    <>
      <Mixed text={effect.text} />
      {effect.from && (
        <span className="fx-aside">
          <Mixed text={t('fxFrom', { names: effect.from.join(', ') })} />
        </span>
      )}
      {markLimited && effect.limited && <span className="fx-aside">{t('fxLimited')}</span>}
    </>
  )
}

function EffectList({ effects }: { effects: Effect[] }) {
  const { t } = useI18n()
  const all = effects.length > 1 && effects.every((e) => e.limited)
  return (
    <>
      <ul className="fx-list">
        {effects.map((e) => (
          <li key={e.term}>
            <EffectText effect={e} markLimited={!all} />
          </li>
        ))}
      </ul>
      {all && <p className="fx-aside">{t('fxLimitedAll')}</p>}
    </>
  )
}

function Block({ title, effects, children }: { title: string; effects: Effect[]; children?: ReactNode }) {
  if (!effects.length) return null
  return (
    <>
      <h5>{title}</h5>
      <EffectList effects={effects} />
      {children}
    </>
  )
}

function Careful({ effects }: { effects: Effect[] }) {
  const { t } = useI18n()
  return (
    <Block title={t('fxCareful')} effects={effects}>
      <p className="fx-advice">{t('fxCarefulAdvice')}</p>
    </Block>
  )
}

function Hazards({ hazards }: { hazards: Notice[] }) {
  const { t } = useI18n()
  if (!hazards.length) return null
  return (
    <div className="fx-hazard">
      <p className="fx-head">
        <Mark shape="notice" />
        {t('fxNotice')}
      </p>
      {hazards.map((h) => (
        <div key={h.id} className="fx-notice">
          <p>
            <Mixed text={h.text} />
            {h.limited && <span className="fx-aside">{t('fxLimited')}</span>}
          </p>
          <Sources sources={h.sources} />
        </div>
      ))}
    </div>
  )
}

/** The one part about side effects that is always open. */
function Serious({ effects, lead }: { effects: Effect[]; lead: string }) {
  if (!effects.length) return null
  return (
    <div className="fx-serious">
      <p className="fx-head">
        <Mark shape="serious" />
        <span>{lead}</span>
      </p>
      <ul>
        {effects.map((e) => (
          <li key={e.term}>
            <EffectText effect={e} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function NoData({ names, all = false, medicine = false }: { names: string[]; all?: boolean; medicine?: boolean }) {
  const { t } = useI18n()
  if (!names.length) return null
  const shown =
    all || names.length <= NAMED
      ? names.join(', ')
      : t('fxAndMore', { names: names.slice(0, NAMED).join(', '), count: names.length - NAMED })
  const key = medicine ? (names.length > 1 ? 'fxNoDataYetMany' : 'fxNoDataYet') : names.length > 1 ? 'fxNoDataMany' : 'fxNoData'
  return (
    <p className="fx-none">
      <Mixed text={t(key, { name: shown })} />
    </p>
  )
}

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="fx-details">
      <summary>{title}</summary>
      <div className="fx-body">{children}</div>
    </details>
  )
}

const BORROWED = {
  systemic: 'fxFromSystemic', eye: 'fxFromEye', ear: 'fxFromEar',
  assumed_topical: 'fxAssumedSkin', assumed_eye: 'fxAssumedEye', assumed_nasal: 'fxAssumedNose', assumed_inhaled: 'fxAssumedInhaled',
} as const

function Medicine({ view }: { view: Of<'medicine'> }) {
  const { t } = useI18n()
  const known = view.common.length + view.serious.length + view.careful.length > 0
  return (
    <>
      {view.borrowed.map((b) => (
        <p key={b.from} className="fx-basis">
          <Mixed text={t(BORROWED[b.from], { name: b.names.join(', ') })} />
        </p>
      ))}
      <Serious effects={view.serious} lead={t('fxHelpIf')} />
      <NoData names={view.noData} medicine />
      {view.otherForm.length > 0 && (
        <p className="fx-none">
          <Mixed text={t(view.otherForm.length > 1 ? 'fxOtherFormMany' : 'fxOtherForm', { name: view.otherForm.join(', ') })} />
        </p>
      )}
      {known && (
        <Disclosure title={t(view.common.length ? 'fxMore' : view.careful.length ? 'fxCareful' : 'fxAbout')}>
          {!view.common.length && <p className="fx-none">{t('fxNoCommon')}</p>}
          <Block title={t('fxCommon')} effects={view.common} />
          <Careful effects={view.careful} />
          <p className="fx-summary">{t('fxSummaryMedicine')}</p>
          <Sources sources={view.sources} />
        </Disclosure>
      )}
    </>
  )
}

function Herb({ view }: { view: Of<'herb'> }) {
  const { t } = useI18n()
  const { herb } = view
  if (!herb) return <NoData names={view.noData} />
  return (
    <>
      <Serious effects={herb.serious} lead={t('fxHelpSigns')} />
      <NoData names={view.noData} />
      <Disclosure title={t('fxMoreHerb')}>
        <Block title={t('fxReported')} effects={herb.common} />
        <Careful effects={herb.careful} />
        <p className="fx-summary">{t('fxSummaryHerb')}</p>
        <Sources sources={herb.sources} />
      </Disclosure>
    </>
  )
}

function Group({ group, withCommon }: { group: HerbGroup; withCommon: boolean }) {
  const { t } = useI18n()
  const shown = withCommon || group.serious.length > 0 || group.careful.length > 0
  if (!shown) return null
  return (
    <div className="fx-group">
      <h5 className="fx-herb">
        <Mixed text={group.name} />
      </h5>
      {group.serious.length > 0 && (
        <>
          <p className="fx-sub fx-sub-serious">
            <Mark shape="serious" />
            {t('fxSerious')}
          </p>
          <EffectList effects={group.serious} />
        </>
      )}
      {group.careful.length > 0 && (
        <>
          <p className="fx-sub">{t('fxCareful')}</p>
          <EffectList effects={group.careful} />
        </>
      )}
      {withCommon && group.common.length > 0 && (
        <>
          <p className="fx-sub">{t('fxReported')}</p>
          <EffectList effects={group.common} />
        </>
      )}
      <Sources sources={group.sources} />
    </div>
  )
}

function Mixture({ view }: { view: Of<'mixture'> }) {
  const { t } = useI18n()
  const [all, setAll] = useState(false)
  const { flagged, others, noData } = view
  if (!flagged.length && !others.length) return <NoData names={noData} />
  const more = others.length > 0 || flagged.some((g) => g.common.length) || noData.length > NAMED
  return (
    <>
      <p className="fx-basis">{t('fxSingleHerbs')}</p>
      <Serious effects={view.serious} lead={t('fxHelpSigns')} />
      <Disclosure title={t('fxMoreMixture')}>
        {flagged.map((g) => (
          <Group key={g.id} group={g} withCommon={all} />
        ))}
        {all && others.map((g) => <Group key={g.id} group={g} withCommon />)}
        {flagged.some((g) => g.careful.length) && <p className="fx-advice">{t('fxCarefulAdvice')}</p>}
        <NoData names={noData} all={all} />
        {more && (
          <button type="button" className="btn" aria-expanded={all} onClick={() => setAll(!all)}>
            {t(all ? 'showFewer' : 'fxShowMore')}
          </button>
        )}
        <p className="fx-summary">{t('fxSummaryHerb')}</p>
      </Disclosure>
    </>
  )
}

/** Notices about metals, toxic plants and the like, for the top of a confirmed item's card. */
export function Warnings({ item, reference }: { item: IdentifiedItem; reference: Reference }) {
  const { lang, t } = useI18n()
  const herbal = isAyurvedic(item.kind)
  const loaded = useSideEffects(herbal ? (reference.ayurveda ?? null) : null)
  if (item.status !== 'sure' || !herbal || loaded.state !== 'herbal') return null
  const view = herbalView(lang, item, loaded.ayurveda, loaded.data)
  if (!view || !('hazards' in view) || !view.hazards.length) return null
  return (
    <section className="fx fx-warnings" aria-label={`${t('fxNotice')}: ${ayurvedicName(lang, { ...item, name: item.name ?? item.raw }, reference.ayurveda ?? null)}`}>
      <Hazards hazards={view.hazards} />
    </section>
  )
}

/** Side effects for a confirmed item, shown below its composition. */
export function SideEffects({ item, reference }: { item: IdentifiedItem; reference: Reference }) {
  const { lang, t } = useI18n()
  const herbal = isAyurvedic(item.kind)
  const loaded = useSideEffects(herbal ? (reference.ayurveda ?? null) : null)
  if (item.status !== 'sure' || (herbal && !reference.ayurveda)) return null
  if (loaded.state === 'loading') return null

  const view =
    loaded.state === 'medicine' && !herbal
      ? medicineView(lang, item, loaded.data, (id) => ingredientName(id, reference.ingredients))
      : loaded.state === 'herbal'
        ? herbalView(lang, item, loaded.ayurveda, loaded.data)
        : null
  if (!view && (loaded.state !== 'failed' || (!herbal && !item.ingredients.length))) return null

  return (
    <section className="fx" aria-label={`${t('fxTitle')}: ${ayurvedicName(lang, { ...item, name: item.name ?? item.raw }, reference.ayurveda ?? null)}`}>
      <h4>{t('fxTitle')}</h4>
      {!view ? (
        <p className="fx-none">{t('fxUnavailable')}</p>
      ) : view.kind === 'medicine' ? (
        <Medicine view={view} />
      ) : view.kind === 'herb' ? (
        <Herb view={view} />
      ) : (
        <Mixture view={view} />
      )}
    </section>
  )
}
