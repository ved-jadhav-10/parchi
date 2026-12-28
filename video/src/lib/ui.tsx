import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion'
import { C, FONT, ease } from '../tokens'
import { useFilm } from '../context'

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
export const prog = (f: number, a: number, b: number, easing: (t: number) => number = ease.inOut) =>
  interpolate(f, [a, b], [0, 1], { ...clamp, easing })

/**
 * Narration caption: a white pill, large enough to read when the film is a phone's width. The whole line fades in at
 * once, so no letter is ever cut at the pill's edge. Times are local to the enclosing Sequence.
 */
export const Caption: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => {
  const { lang } = useFilm()
  const f = useCurrentFrame()
  const inT = prog(f, from, from + 10, ease.out)
  const o = inT * (1 - prog(f, to - 8, to))
  if (f < from || f > to) return null
  return (
    <>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 200, opacity: o, pointerEvents: 'none', background: `linear-gradient(to bottom, rgba(250,250,253,0), ${C.bg} 62%)` }} />
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 46, display: 'flex', justifyContent: 'center', pointerEvents: 'none', opacity: o, transform: `translateY(${(1 - inT) * 16}px)` }}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 72,
          lineHeight: lang === 'hi' ? 1.45 : 1.2,
          letterSpacing: lang === 'hi' ? 0 : '-0.015em',
          color: C.ink,
          background: C.white,
          padding: lang === 'hi' ? '8px 54px 8px' : '18px 54px 22px',
          borderRadius: 999,
          boxShadow: '0 0 0 2px rgba(18,32,86,0.10), 0 14px 40px rgba(18,32,86,0.22)',
          whiteSpace: 'nowrap',
        }}
      >
        {children}
      </div>
    </div>
    </>
  )
}

/** Two concentric accent rings from a click point (staggered 3 frames). */
export const Ripple: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const f = useCurrentFrame()
  return (
    <>
      {[0, 3].map((d) => {
        const t = prog(f, at + d, at + d + 14, ease.out)
        if (f < at + d || t >= 1) return null
        const r = 14 + t * (d ? 78 : 54)
        return <div key={d} style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', border: `3px solid ${C.accent}`, opacity: 1 - t, pointerEvents: 'none' }} />
      })}
    </>
  )
}

/** The brand wipe: an ink panel with a soft-indigo leading edge crossing the frame, fully covering it at the cut. */
export const Wipe: React.FC<{ dur?: number }> = ({ dur = 22 }) => {
  const f = useCurrentFrame()
  const t = prog(f, 0, dur, Easing.bezier(0.6, 0, 0.3, 1))
  const x = interpolate(t, [0, 1], [-112, 112])
  return (
    <AbsoluteFill style={{ overflow: 'hidden', pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', top: 0, bottom: 0, width: '112%', left: `${x}%`, background: C.ink }}>
        <div style={{ position: 'absolute', top: 0, bottom: 0, right: '100%', width: 40, background: C.accentSoft }} />
      </div>
    </AbsoluteFill>
  )
}

/** The hand-drawn lines from the opening of the earlier film, drawn on with pathLength. White on indigo. */
export const SCRIBBLE = [
  { d: 'M250 36C410 78 590 140 760 238C610 262 450 228 346 262C276 288 292 340 410 366C530 390 654 408 760 452', w: 2.2, o: 1, a: 0, b: 44 },
  { d: 'M262 540C330 494 424 496 522 528C620 558 702 592 760 612', w: 1.6, o: 0.6, a: 6, b: 40 },
  { d: 'M270 640C262 572 320 526 408 538C524 554 642 600 760 640', w: 2.2, o: 1, a: 12, b: 50 },
  { d: 'M300 150C400 140 500 160 580 196', w: 1.4, o: 0.45, a: 16, b: 46 },
]
export const Scribble: React.FC<{ start?: number; transform?: string }> = ({ start = 0, transform = 'translate(500 -40) scale(1.8)' }) => {
  const f = useCurrentFrame() - start
  return (
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }} fill="none" stroke="#fff" strokeLinecap="round">
      <g transform={transform}>
        {SCRIBBLE.map((p, i) => (
          <path key={i} d={p.d} pathLength={1} strokeWidth={p.w} strokeOpacity={p.o} strokeDasharray="1 1" strokeDashoffset={1 - prog(f, p.a, p.b, ease.out)} />
        ))}
        {[[620, 150, 11, 30], [694, 476, 8, 38], [318, 596, 5, 44]].map(([cx, cy, r, a], i) => (
          <circle key={i} cx={cx} cy={cy} r={r * prog(f, a, a + 12, ease.out)} fill="#fff" stroke="none" />
        ))}
      </g>
    </svg>
  )
}

