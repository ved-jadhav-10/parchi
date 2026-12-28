import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { useFilm } from '../context'
import { C, FONT, ease } from '../tokens'
import { prog, Scribble } from '../lib/ui'
import { Slip } from './Slip'

/** Opening: one subject (the sample slip), one arc: rise with a small overshoot, hover, settle. */
export const Hero: React.FC = () => {
  const f = useCurrentFrame()
  const { lang, t } = useFilm()
  const hi = lang === 'hi'
  const rise = prog(f, 12, 52, ease.land)
  const y = (1 - rise) * 940
  const rot = 2.5 + (1 - rise) * 5
  const bob = f > 52 ? Math.sin(((f - 52) / 64) * Math.PI * 2) * 4 * Math.min(1, (f - 52) / 20) : 0
  const lift = 18 + 14 * Math.min(1, rise)
  const line = (i: number) => {
    const p = prog(f, 16 + i * 8, 34 + i * 8, ease.out)
    return <div style={{ opacity: p, transform: `translateY(${(1 - p) * 34}px)` }}>{t.hero[i]}</div>
  }
  const badge = prog(f, 40, 56, ease.out)
  return (
    <AbsoluteFill style={{ background: C.accent }}>
      <Scribble start={0} />
      <div style={{ position: 'absolute', left: 104, top: 318, fontFamily: FONT, color: C.white }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 16,
            padding: '10px 32px 10px 14px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.16)',
            fontSize: 38,
            lineHeight: 1.5,
            fontWeight: 600,
            opacity: badge,
            transform: `translateY(${(1 - badge) * 12}px)`,
            marginBottom: 36,
          }}
        >
          <span style={{ width: 50, height: 50, borderRadius: '50%', background: C.white, display: 'grid', placeItems: 'center' }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
              <path d="m8.5 8.5 7 7" />
            </svg>
          </span>
          {t.badge}
        </div>
        <div style={{ fontSize: hi ? 92 : 94, lineHeight: hi ? 1.34 : 1.1, fontWeight: 700, letterSpacing: hi ? 0 : '-0.035em', whiteSpace: 'nowrap' }}>
          {line(0)}
          {line(1)}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 1140, top: 118 + y + bob, transform: `rotate(${rot}deg)`, filter: `drop-shadow(0 ${lift}px ${lift * 1.8}px rgba(18,32,86,0.34))` }}>
        <Slip />
      </div>
    </AbsoluteFill>
  )
}
