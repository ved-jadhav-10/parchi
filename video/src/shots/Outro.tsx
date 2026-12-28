import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { useFilm } from '../context'
import { C, FONT, ease } from '../tokens'
import { prog, Scribble } from '../lib/ui'

/** The app's mark (src/shared/ui/LogoMark.tsx), in white with the last line in ink. */
const Mark: React.FC<{ h: number }> = ({ h }) => (
  <svg viewBox="24 8 52 80" width={(h * 52) / 80} height={h} aria-hidden="true">
    <path d="M28 16a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v70l-5.5-6-5.5 6-5.5-6-5.5 6-5.5-6-5.5 6-5.5-6-5.5 6z" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M38 33h24M38 46h24" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
    <path d="M38 59h14" stroke={C.ink} strokeWidth="4.5" strokeLinecap="round" />
  </svg>
)

/** Close: the line, then the slip mark shrinks into the wordmark lockup, holds, and clears so the film can loop. */
export const Outro: React.FC = () => {
  const f = useCurrentFrame()
  const { lang, t } = useFilm()
  const hi = lang === 'hi'
  const head = prog(f, 4, 20, ease.out) * (1 - prog(f, 36, 46))
  const lock = prog(f, 40, 66, ease.inOut)
  const word = prog(f, 54, 70, ease.out)
  const tag = prog(f, 62, 76, ease.out)
  const clear = 1 - prog(f, 95, 104)
  const markH = interpolate(lock, [0, 1], [520, 230])
  return (
    <AbsoluteFill style={{ background: C.accent, fontFamily: FONT, color: C.white }}>
      <AbsoluteFill style={{ opacity: (1 - 0.85 * prog(f, 36, 62)) * clear }}>
        <Scribble start={-60} transform="translate(760 -40) scale(1.5)" />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 132, top: 360, opacity: head, transform: `translateY(${(1 - head) * 30}px)` }}>
        <div style={{ fontSize: 130, fontWeight: 700, letterSpacing: hi ? 0 : '-0.035em', lineHeight: hi ? 1.34 : 1.08 }}>
          {t.outro[0]}
          <br />
          {t.outro[1]}
        </div>
      </div>
      <AbsoluteFill style={{ opacity: clear }}>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', opacity: prog(f, 38, 48) }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 48 }}>
            <Mark h={markH} />
            {lock > 0 && (
              <div style={{ fontSize: 210, fontWeight: 700, letterSpacing: '-0.04em', opacity: word, width: 640 * lock, transform: `translateX(${(1 - word) * -40}px)` }}>Parchi</div>
            )}
          </div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 750, textAlign: 'center', fontSize: hi ? 52 : 54, lineHeight: 1.5, fontWeight: 600, opacity: tag, transform: `translateY(${(1 - tag) * 14}px)` }}>
          {t.notAdvice}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}
