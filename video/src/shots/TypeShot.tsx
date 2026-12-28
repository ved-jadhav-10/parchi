import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { useFilm } from '../context'
import { PageCam, whole, type CamKey } from '../lib/PageCam'
import { Caption, prog, Ripple } from '../lib/ui'
import { C } from '../tokens'

// The four names, a capture for each letter: [frames per letter, frames the suggestions rest, frames after Enter]
const NAMES: [name: string, perLetter: number, rest: number, after: number][] = [
  // each whole name rests in the field for half a second before it is added
  ['Dolo 650', 2.5, 14, 9],
  ['Sinarest', 1.2, 14, 5],
  ['Thyronorm 50', 1.2, 14, 5],
  ['Ashwagandha', 1.2, 14, 16],
]
const START = 8

const script: { at: number; state: string }[] = [{ at: 0, state: 'type-0-0' }]
const picks: number[] = []
let t = START
NAMES.forEach(([name, perLetter, rest, after], i) => {
  for (let n = 1; n <= name.length; n++) script.push({ at: Math.round(t + (n - 1) * perLetter), state: `type-${i}-${n}` })
  t += name.length * perLetter + rest
  picks.push(Math.round(t))
  script.push({ at: Math.round(t), state: `type-${i + 1}-0` })
  t += after
})

/** The real field and its suggestions, then the list it built. */
export const TypeShot: React.FC = () => {
  const f = useCurrentFrame()
  const { lang, t: words, shot } = useFilm()
  const state = [...script].reverse().find((s) => f >= s.at)!.state
  // close on the field while the names go in, then back to see the list they built
  const close: CamKey = { frame: 26, cx: 264, cy: 326, zoom: 2.2 }
  const keys = [whole(0), close, { ...close, frame: picks[3] - 2 }, whole(picks[3] + 12)]
  const aside = prog(f, 4, 22) * (1 - prog(f, picks[3] - 2, picks[3] + 8))
  const option = shot('type-0-8').options[0]
  return (
    <AbsoluteFill>
      <PageCam src={`textures/${lang}/${state}.jpg`} pageH={720} keys={keys}>
        {/* the list column steps aside during the close-up, so no card is cut in half at the frame's edge */}
        <div style={{ position: 'absolute', left: 486, top: -200, width: 1000, height: 1120, background: C.bg, opacity: aside }} />
        {/* the first name is picked from the suggestions: a ring where it was chosen */}
        <Ripple x={option.x + 120} y={option.y + option.h / 2} at={picks[0] - 6} />
      </PageCam>
      <Caption from={8} to={152}>{words.type}</Caption>
    </AbsoluteFill>
  )
}
