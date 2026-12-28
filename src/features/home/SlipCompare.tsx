import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { useI18n } from '../../shared/i18n'
import { Mark } from '../../shared/ui/Mark'
import { SHARED_INGREDIENT, THREE } from './sample'
import { T, useHomeText } from './text'

/**
 * Three names as typed, and what Parchi reads in them, with a divide that can be dragged or moved by the arrow keys.
 * Where there is no room for the two side by side, the stylesheet puts one under the other.
 */
export function SlipCompare() {
  const { t } = useI18n()
  const h = useHomeText()
  const [pos, setPos] = useState(50)
  const dragging = useRef(false)

  const moveTo = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setPos(Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100)))
  }

  return (
    <figure className="home-compare">
      <figcaption className="home-compare__caption">
        <T k="compareCaption" />{' '}
        <span className="home-compare__hint">
          <T k="compareDrag" />
        </span>
      </figcaption>
      <div
        className="home-compare__stage"
        style={{ '--pos': `${pos}%` } as CSSProperties}
        onPointerDown={(e) => {
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          // a finger may only be starting to scroll the page
          if (e.pointerType === 'mouse') moveTo(e)
        }}
        onPointerMove={(e) => dragging.current && moveTo(e)}
        onPointerUp={(e) => {
          if (dragging.current) moveTo(e)
          dragging.current = false
        }}
        onPointerCancel={() => (dragging.current = false)}
      >
        <div className="home-compare__panel home-compare__panel--before">
          <p className="home-compare__label">
            <T k="compareTyped" />
          </p>
          <ul className="home-compare__rows">
            {THREE.map((line) => (
              <li key={line.typed}>
                <span className="home-compare__typed" lang="en">
                  {line.typed}
                </span>
              </li>
            ))}
          </ul>
          <p className="home-compare__foot">
            <T k="compareNowhere" />
          </p>
        </div>

        <div className="home-compare__panel home-compare__panel--after">
          <p className="home-compare__label">
            <T k="compareReads" />
          </p>
          <ul className="home-compare__rows">
            {THREE.map((line) => (
              <li key={line.typed}>
                <span className="home-compare__brand" lang="en">
                  {line.name}
                </span>
                <span className="home-compare__reads">
                  <b lang="en">
                    {SHARED_INGREDIENT} {line.mg} mg
                  </b>{' '}
                  <T k="compareEach" />
                </span>
              </li>
            ))}
          </ul>
          <div className="home-compare__foot home-compare__total">
            <span className="home-tier" data-tier="important">
              <Mark shape="serious" />
              {t('xcImportant')}
            </span>
            <p>
              <T k="compareResult" params={{ ingredient: SHARED_INGREDIENT }} />
            </p>
          </div>
        </div>

        <div className="home-compare__handle" aria-hidden="true">
          <span className="home-compare__knob">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 6-6 6 6 6M15 6l6 6-6 6" />
            </svg>
          </span>
        </div>

        <input
          className="home-compare__range"
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(pos)}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label={h('compareRange')}
          aria-valuetext={h(pos > 50 ? 'compareMoreTyped' : 'compareMoreRead')}
        />
      </div>
    </figure>
  )
}
