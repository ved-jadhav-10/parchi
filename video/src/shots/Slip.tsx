import { useFilm } from '../context'
import { C, FONT } from '../tokens'

const W = 660
const TEETH = 22
/** The app's colours for an important finding (tokens.css --tier-interrupt and its background). */
const IMPORTANT = '#B42318'
const IMPORTANT_BG = '#FEF0EE'

/** The torn paper slip of the opening, drawn here: a sample list, not a capture. */
export const Slip: React.FC = () => {
  const { lang, t } = useFilm()
  const hi = lang === 'hi'
  const teeth = Array.from({ length: TEETH }, (_, i) => `${((i + 0.5) * W) / TEETH},30 ${((i + 1) * W) / TEETH},0`).join(' ')
  const rule = `3px dashed ${C.border}`
  return (
    <div style={{ width: W, fontFamily: FONT, color: C.ink }}>
      <div style={{ background: C.slip, padding: '34px 46px 14px', borderRadius: '14px 14px 0 0' }}>
        <div style={{ fontSize: 30, lineHeight: 1.5, fontWeight: 600, color: C.inkMuted, paddingBottom: 10, borderBottom: rule }}>{t.slip.title}</div>
        {t.slip.rows.map(([name, what]) => (
          <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 16, padding: '19px 0', borderBottom: rule, whiteSpace: 'nowrap', lineHeight: 1.5 }}>
            <span style={{ fontSize: 34, fontWeight: 700 }}>{name}</span>
            <span style={{ fontSize: 28, fontWeight: 500, color: C.inkMuted }}>{what}</span>
          </div>
        ))}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, marginTop: 26, padding: '7px 24px', borderRadius: 999, background: IMPORTANT_BG, color: IMPORTANT, fontSize: 30, lineHeight: 1.5, fontWeight: 700 }}>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3 2.5 20h19L12 3Z" />
            <path d="M12 10v4M12 17.2v.1" />
          </svg>
          {t.slip.important}
        </div>
        <div style={{ marginTop: 18, fontSize: 32, lineHeight: hi ? 1.55 : 1.4, fontWeight: 600, textWrap: 'pretty' }}>{t.slip.finding}</div>
        <div style={{ fontSize: 28, lineHeight: 1.5, fontWeight: 500, color: C.inkMuted, marginTop: 22 }}>{t.slip.foot}</div>
      </div>
      <svg width={W} height={30} viewBox={`0 0 ${W} 30`} style={{ display: 'block', marginTop: -1 }}>
        <polygon points={`0,0 ${teeth}`} fill={C.slip} />
      </svg>
    </div>
  )
}
