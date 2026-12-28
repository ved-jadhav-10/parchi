import { useI18n } from '../../shared/i18n'
import { Mark } from '../../shared/ui/Mark'
import { SHARED_INGREDIENT, THREE } from './sample'
import { SlipCompare } from './SlipCompare'
import { T, useHomeText } from './text'

const STEPS = [
  ['step1', 'step1Text'],
  ['step2', 'step2Text'],
  ['step3', 'step3Text'],
  ['step4', 'step4Text'],
] as const
const SHOWS = ['showsContents', 'showsFormulas', 'showsEffects', 'showsCareful', 'showsInteractions', 'showsBanned', 'showsMetals'] as const
const BOTH = ['bothPlants', 'bothProducts', 'bothProblems', 'bothHindi'] as const
const LIMITS = ['limitsReview', 'limitsBrands', 'limitsEffects', 'limitsDose'] as const

export function HowItWorks() {
  return (
    <section className="home-section home-how" id="how" aria-labelledby="how-title">
      <div className="home-section__head">
        <h2 id="how-title" tabIndex={-1}>
          <T k="howTitle" />
        </h2>
        <p className="home-lead">
          <T k="howLead" />
        </p>
      </div>
      <ol className="home-how__grid">
        {STEPS.map(([title, text], i) => (
          <li key={title}>
            <span className="home-how__tile" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h3>
                <T k={title} />
              </h3>
              <p>
                <T k={text} />
              </p>
            </div>
          </li>
        ))}
      </ol>
      <div className="home-how__foot">
        <p>
          <T k="howSample" />
        </p>
        <ul className="home-chips">
          {THREE.map((line) => (
            <li key={line.name} lang="en">
              {line.name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function Compare() {
  return (
    <section className="home-section home-compare-section" id="compare" aria-labelledby="compare-title">
      <div className="home-section__head">
        <h2 id="compare-title" tabIndex={-1}>
          <T k="compareTitle" />
        </h2>
        <p className="home-lead">
          <T k="compareLead" params={{ ingredient: SHARED_INGREDIENT }} />
        </p>
      </div>
      <SlipCompare />
    </section>
  )
}

/** The dark card and the two under it make one card of the stack, a screen tall like the others. */
export function ShowsAndLimits() {
  const { t } = useI18n()
  const h = useHomeText()
  return (
    <div className="home-finale">
      <section className="home-inform" id="shows" aria-labelledby="shows-title">
        <div>
          <h2 id="shows-title" tabIndex={-1}>
            <T k="informTitle" />
          </h2>
          <p className="home-lead">
            <T k="informLead" />
          </p>
        </div>
        <div>
          <ul className="home-tiers" aria-label={h('tiersLabel')}>
            <li>
              <span className="home-tier" data-tier="important">
                <Mark shape="serious" />
                {t('xcImportant')}
              </span>
              <span>
                <T k="tierImportant" />
              </span>
            </li>
            <li>
              <span className="home-tier" data-tier="note">
                <Mark shape="notice" />
                {t('xcNote')}
              </span>
              <span>
                <T k="tierNote" />
              </span>
            </li>
            <li>
              <span className="home-tier" data-tier="unchecked">
                <T k="notChecked" />
              </span>
              <span>
                <T k="tierNotChecked" />
              </span>
            </li>
          </ul>
          <ul className="home-pills" aria-label={h('navShows')}>
            {SHOWS.map((key) => (
              <li key={key}>
                <T k={key} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="home-more" aria-label={h('cardsLabel')}>
        <article className="home-card" aria-labelledby="both-title">
          <h2 id="both-title">
            <T k="bothTitle" />
          </h2>
          <ul>
            {BOTH.map((key) => (
              <li key={key}>
                <T k={key} />
              </li>
            ))}
          </ul>
        </article>
        <article className="home-card" aria-labelledby="limits-title">
          <h2 id="limits-title">
            <T k="limitsTitle" />
          </h2>
          <ul>
            {LIMITS.map((key) => (
              <li key={key}>
                <T k={key} />
              </li>
            ))}
          </ul>
          <a id="home-card-sources" className="home-btn home-btn--ink home-card__cta" href="#sources">
            <T k="whereFrom" />
          </a>
        </article>
      </section>
    </div>
  )
}

export function Closing() {
  return (
    <section className="home-cta" aria-labelledby="cta-title">
      <svg className="home-cta__art" viewBox="0 0 700 420" preserveAspectRatio="xMaxYMid slice" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
        <path strokeWidth="2" d="M60 30C260 60 460 110 700 190C520 220 340 180 220 230C130 268 160 330 320 346C470 360 600 372 700 396" />
        <path strokeWidth="1.5" strokeOpacity=".5" d="M120 380C220 330 360 340 500 382" />
        <circle cx="560" cy="90" r="9" fill="currentColor" stroke="none" />
        <circle cx="640" cy="330" r="6" fill="currentColor" stroke="none" />
      </svg>
      <h2 id="cta-title">
        <T k="ctaTitle" />
      </h2>
      <p>
        <T k="ctaText" />
      </p>
      <div className="home-actions">
        <a id="home-cta-check" className="home-btn home-btn--white" href="#list">
          <T k="check" />
        </a>
        <a id="home-cta-sources" className="home-btn home-btn--ghost" href="#sources">
          <T k="seeSources" />
        </a>
      </div>
    </section>
  )
}
