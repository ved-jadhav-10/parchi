import { useEffect, useRef, useState } from 'react'
import { sourceFacts } from '../sources'
import { T, useHomeText } from './text'

const COUNT_MS = 1400
const number = (n: number) => n.toLocaleString('en-IN')

/** Counts up to the number when `run` turns true. The true number is what shows before that, and what is read out. */
function CountUp({ to, run }: { to: number; run: boolean }) {
  const [shown, setShown] = useState(to)
  useEffect(() => {
    if (!run || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const done = Math.min(1, Math.max(0, (now - start) / COUNT_MS))
      setShown(Math.round(to * (1 - (1 - done) ** 3)))
      if (done < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      setShown(to)
    }
  }, [run, to])
  return (
    <>
      <span className="visually-hidden">{number(to)}</span>
      <span aria-hidden="true" data-testid="figure">
        {number(shown)}
      </span>
    </>
  )
}

export function Figures() {
  const h = useHomeText()
  const box = useRef<HTMLElement>(null)
  const [run, setRun] = useState(false)
  useEffect(() => {
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setRun(true)
        seen.disconnect()
      },
      { threshold: 0.4 },
    )
    seen.observe(box.current!)
    return () => seen.disconnect()
  }, [])

  const { brands, interactions, ayurveda } = sourceFacts
  const figures = [
    { to: brands.entries, label: 'figBrands', note: <T k="figBrandsNote" /> },
    { to: interactions.pairs, label: 'figPairs', note: <T k="figPairsNote" /> },
    { to: ayurveda.herbs + ayurveda.recipes + ayurveda.products, label: 'figAyurveda', note: <T k="figAyurvedaNote" params={{ ...ayurveda }} /> },
    { to: 0, label: 'figSent', note: <T k="figSentNote" /> },
  ] as const

  return (
    <section className="home-figures" ref={box} aria-label={h('figuresLabel')}>
      <ul>
        {figures.map((figure) => (
          <li key={figure.label}>
            <strong>
              <CountUp to={figure.to} run={run} />
            </strong>
            <span>
              <T k={figure.label} />
            </span>
            <small>{figure.note}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}
