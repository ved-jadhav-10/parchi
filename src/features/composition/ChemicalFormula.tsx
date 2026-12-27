import { formulaParts } from './formula'

export const ChemicalFormula = ({ formula }: { formula: string }) => (
  <span className="chem" translate="no">
    {formulaParts(formula).map((p, i) =>
      p.as === 'sub' ? <sub key={i}>{p.text}</sub> : p.as === 'sup' ? <sup key={i}>{p.text}</sup> : p.text,
    )}
  </span>
)
