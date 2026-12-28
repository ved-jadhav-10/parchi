import { useI18n } from '../../shared/i18n'
import { Mark } from '../../shared/ui/Mark'
import { useFilm } from './Film'
import { ArrowIcon, LeafIcon, PillIcon } from './icons'
import { SHARED_INGREDIENT, SLIP, SLIP_PAIR, type SampleRow } from './sample'
import { T, useHomeText } from './text'

/** The torn bottom edge of the slip: 10 teeth, 12px deep. */
const TORN = `polygon(0 0, 100% 0, ${Array.from({ length: 21 }, (_, n) => 20 - n)
  .map((i) => `${i * 5}% ${i % 2 ? 'calc(100% - 12px)' : '100%'}`)
  .join(', ')})`

function Contents({ row }: { row: SampleRow }) {
  if (!row.ingredient) return <T k="herb" />
  const { name, amount, unit } = row.ingredient
  if (row.more) return <T k="andMore" params={{ ingredient: name, count: row.more }} />
  return (
    <span lang="en">
      {name} {amount} {unit}
    </span>
  )
}

/** The doctor's scribble, settling into clean lines. */
const Scribble = () => (
  <svg className="home-hero__art" viewBox="0 0 760 640" preserveAspectRatio="xMaxYMid slice" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
    <path className="home-draw" pathLength="1" strokeWidth="2.2" d="M250 36C410 78 590 140 760 238C610 262 450 228 346 262C276 288 292 340 410 366C530 390 654 408 760 452" />
    <path className="home-draw home-draw--2" pathLength="1" strokeWidth="1.6" strokeOpacity=".6" d="M262 540C330 494 424 496 522 528C620 558 702 592 760 612" />
    <path className="home-draw home-draw--3" pathLength="1" strokeWidth="2.2" d="M270 640C262 572 320 526 408 538C524 554 642 600 760 640" />
    <path className="home-draw home-draw--2" pathLength="1" strokeWidth="1.4" strokeOpacity=".45" d="M300 150C400 140 500 160 580 196" />
    <circle cx="620" cy="150" r="11" fill="currentColor" stroke="none" />
    <circle cx="694" cy="476" r="8" fill="currentColor" stroke="none" />
    <circle cx="318" cy="596" r="5" fill="currentColor" stroke="none" />
  </svg>
)

export function Hero() {
  const { t } = useI18n()
  const h = useHomeText()
  const film = useFilm()
  return (
    <section className="home-opening" aria-labelledby="home-title">
      <div className="home-stage">
        <div className="home-hero">
          <Scribble />
          <div className="home-hero__copy">
            <p className="home-badge">
              <span className="home-badge__icon">
                <PillIcon size={16} />
              </span>
              <T k="badge" />
            </p>
            <h1 id="home-title" tabIndex={-1}>
              <T k="title" />
            </h1>
            <div className="home-hero__rule" aria-hidden="true" />
            <p className="home-hero__text">
              <T k="heroText" />
            </p>
          </div>

          <div className="home-hero__visual">
            <span className="home-float home-float--a" aria-hidden="true">
              <PillIcon size={28} />
            </span>
            <span className="home-float home-float--b" aria-hidden="true">
              <LeafIcon size={24} />
            </span>
            <div className="home-slip" style={{ clipPath: TORN }}>
              <p className="home-slip__head" id="home-slip-title">
                <T k="sampleList" />
              </p>
              <ul className="home-slip__rows" aria-labelledby="home-slip-title">
                {SLIP.map((row) => (
                  <li key={row.typed}>
                    <span lang="en">{row.typed}</span>
                    <span>
                      <Contents row={row} />
                    </span>
                  </li>
                ))}
              </ul>
              <span className="home-tier" data-tier="important">
                <Mark shape="serious" />
                {t('xcImportant')}
              </span>
              <p className="home-slip__alert">
                <T k="heroAlert" params={{ ingredient: SHARED_INGREDIENT, a: SLIP_PAIR[0], b: SLIP_PAIR[1] }} />
              </p>
              <p className="home-slip__foot">
                <T k="askSomeone" />
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="home-hero__bar">
        {!film.stacked && film.control}
        <a id="home-hero-check" className="home-btn home-btn--ink" href="#list">
          {h('check')} <ArrowIcon />
        </a>
        <a className="home-btn home-btn--tint" href="#how">
          {h('navHow')}
        </a>
        {film.stacked && film.control}
      </div>
      {film.screen}
    </section>
  )
}
