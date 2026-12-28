import { useEffect, useRef, type ReactNode } from 'react'
import { fill, useI18n } from '../../shared/i18n'
import { sourcesMessages } from '../../shared/i18n/sources'
import facts from './facts.json'
import './sources-page.css'

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' }
const OGL_URL = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/'
/** Required by the licence, in these words. */
const OGL_STATEMENT = 'Contains public sector information licensed under the Open Government Licence v3.0.'

type Key = keyof typeof sourcesMessages

function Links({ links }: { links: [string, string][] }) {
  const { t } = useI18n()
  return (
    <p className="src-links">
      {links.map(([label, url]) => (
        <a key={url} href={url} {...NEW_TAB} lang="en">
          {label}
          <span className="visually-hidden">. {t('newTab')}</span>
        </a>
      ))}
    </p>
  )
}

export function SourcesPage() {
  const { lang, t } = useI18n()
  const s = (key: Key, params?: Record<string, string | number>) => fill(sourcesMessages[key][lang], params)
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN'
  const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
  const n = (value: number) => value.toLocaleString('en-IN')
  const heading = useRef<HTMLHeadingElement>(null)
  const title = t('sourcesLink')

  useEffect(() => {
    scrollTo(0, 0)
    heading.current?.focus()
  }, [])
  useEffect(() => {
    document.title = `${title} - Parchi`
    return () => {
      document.title = 'Parchi'
    }
  }, [title])

  const section = (name: Key, from: ReactNode, when: ReactNode, licence: ReactNode, gaps: ReactNode, links: [string, string][]) => (
    <section>
      <h2>{s(name)}</h2>
      <dl>
        <dt>{s('from')}</dt>
        <dd>{from}</dd>
        <dd className="src-terms">
          {when} {licence}
        </dd>
        <dt>{s('gaps')}</dt>
        <dd>{gaps}</dd>
      </dl>
      <Links links={links} />
    </section>
  )
  const { brands, formulas, sideEffects, interactions, ayurveda, herbSafety, banned } = facts

  return (
    <article className="src">
      <p>
        <a className="src-back" href="#list">
          {t('sourcesBack')}
        </a>
      </p>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      <p>{s('intro')}</p>

      <section>
        <h2>{s('cannot')}</h2>
        <ul>
          <li>{s('cannotReview')}</li>
          <li>{s('cannotComplete')}</li>
          <li>{s('cannotPerson')}</li>
          <li>{s('cannotHandwriting')}</li>
        </ul>
      </section>
      <section>
        <h2>{s('privacy')}</h2>
        <p>{s('privacyStays')}</p>
        <p>{s('privacyScan')}</p>
        <p>{s('privacyStored')}</p>
      </section>

      {section(
        'brands',
        s('brandsFrom', { entries: n(brands.entries), ingredients: n(brands.ingredients), byHand: n(brands.byHand) }),
        s('brandsWhen', { date: day(brands.checkedByHand) }),
        s('brandsLicence'),
        s('brandsGaps'),
        [['Indian-Medicine-Dataset', 'https://github.com/junioralive/Indian-Medicine-Dataset']],
      )}
      {section('formulas', s('formulasFrom', { count: n(formulas.count) }), s('fetchedOn', { date: day(formulas.checked) }), s('formulasLicence'), s('formulasGaps'), [
        ['PubChem', 'https://pubchem.ncbi.nlm.nih.gov/'],
      ])}
      {section(
        'effects',
        s('effectsFrom'),
        s('checkedOn', { date: day(sideEffects.checked) }),
        <>
          {s('effectsLicence')}{' '}
          <a className="src-ogl" href={OGL_URL} {...NEW_TAB} lang="en">
            {OGL_STATEMENT}
            <span className="visually-hidden">. {t('newTab')}</span>
          </a>
        </>,
        s('effectsGaps', { count: n(sideEffects.ingredients), total: n(brands.ingredients) }),
        [
          ['DailyMed', 'https://dailymed.nlm.nih.gov/dailymed/'],
          ['eMC', 'https://www.medicines.org.uk/emc'],
          ['European Medicines Agency', 'https://www.ema.europa.eu/'],
        ],
      )}
      {section(
        'together',
        s('togetherFrom', { rules: n(interactions.rules), pairs: n(interactions.pairs), ingredients: n(interactions.ddiIngredients) }),
        s('checkedOn', { date: day(interactions.checked) }),
        s('togetherLicence'),
        s('togetherGaps'),
        [
          ['DDInter 2.0', 'https://ddinter2.scbdd.com/'],
          ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'],
          ['WHO ATC', 'https://atcddd.fhi.no/atc_ddd_index/'],
        ],
      )}
      {section(
        'recipes',
        s('recipesFrom', { recipes: ayurveda.recipes, products: ayurveda.products, herbs: ayurveda.herbs }),
        s('checkedOn', { date: day(ayurveda.checked) }),
        s('noLicence'),
        s('recipesGaps'),
        [['Ayurvedic Formulary of India, Part I', 'https://archive.org/details/b32232184']],
      )}
      {section('herbs', s('herbsFrom', { rules: herbSafety.rules, notices: herbSafety.notices }), s('checkedOn', { date: day(herbSafety.checked) }), s('noLicence'), s('herbsGaps'), [
        ['LiverTox: liquorice', 'https://www.ncbi.nlm.nih.gov/books/NBK590484/'],
        ['NCCIH', 'https://www.nccih.nih.gov/'],
      ])}
      {section(
        'banned',
        s('bannedFrom', { entries: banned.entries, first: day(banned.lists[0]), second: day(banned.lists[1]) }),
        s('bannedWhen'),
        s('noLicence'),
        s('bannedGaps'),
        [
          ['CDSCO', 'https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2018/UploadNewsFiles/List%20of%20Prohibited%20FDC%20drugs_%20156%20FDCs_%20dated%2002.08.2024.pdf'],
          ['Medical Dialogues', 'https://medicaldialogues.in/news/industry/pharma/health-ministry-bans-16-fdcs-including-amoxicillin-serratiopeptidase-see-full-list-173339'],
        ],
      )}

      <section>
        <h2>{s('software')}</h2>
        <p>{s('softwareFonts')}</p>
        <p>{s('softwareCode')}</p>
        <p>{s('softwareScan')}</p>
        <p className="src-links">
          <a href={`${import.meta.env.BASE_URL}third-party-licences.txt`} {...NEW_TAB}>
            {s('softwareTexts')}
            <span className="visually-hidden">. {t('newTab')}</span>
          </a>
        </p>
      </section>
      <section>
        <h2>{s('project')}</h2>
        <p className="src-links">
          <a href="https://github.com/ved-jadhav-10/parchi" {...NEW_TAB}>
            {s('projectLink')}
            <span className="visually-hidden">. {t('newTab')}</span>
          </a>
        </p>
      </section>
    </article>
  )
}
