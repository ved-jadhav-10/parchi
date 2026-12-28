import { sourceFacts } from '../sources'
import { T, useHomeText } from './text'

export function Figures() {
  const h = useHomeText()
  const { brands, interactions, ayurveda } = sourceFacts
  const figures = [
    { count: brands.entries, label: 'figBrands', note: <T k="figBrandsNote" /> },
    { count: interactions.pairs, label: 'figPairs', note: <T k="figPairsNote" /> },
    { count: ayurveda.herbs + ayurveda.recipes + ayurveda.products, label: 'figAyurveda', note: <T k="figAyurvedaNote" params={{ ...ayurveda }} /> },
    { count: 0, label: 'figSent', note: <T k="figSentNote" /> },
  ] as const

  return (
    <section className="home-figures" aria-label={h('figuresLabel')}>
      <ul>
        {figures.map((figure) => (
          <li key={figure.label}>
            <strong data-testid="figure">{figure.count.toLocaleString('en-IN')}</strong>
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
