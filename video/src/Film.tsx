import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion'
import { LangContext } from './context'
import { useFonts } from './fonts'
import type { Lang } from './strings'
import { C } from './tokens'
import { DISSOLVE, SHOTS, WIPE, type ShotName } from './timeline'
import { Hero } from './shots/Hero'
import { TypeShot } from './shots/TypeShot'
import { AyurvedaShot, InsideShot, PromiseShot, TogetherShot } from './shots/ListShots'
import { ScanShot } from './shots/ScanShot'
import { Outro } from './shots/Outro'
import { prog, Wipe } from './lib/ui'

export type FilmProps = { lang: Lang }

const COMPONENTS: Record<ShotName, React.FC> = {
  hero: Hero,
  type: TypeShot,
  inside: InsideShot,
  together: TogetherShot,
  ayurveda: AyurvedaShot,
  scan: ScanShot,
  promise: PromiseShot,
  outro: Outro,
}

const Dissolve: React.FC<{ on: boolean; children: React.ReactNode }> = ({ on, children }) => {
  const f = useCurrentFrame()
  // straight from one picture to the next: the frame never empties between them
  return <AbsoluteFill style={{ opacity: on ? prog(f, 0, DISSOLVE) : 1 }}>{children}</AbsoluteFill>
}

export const Film: React.FC<FilmProps> = ({ lang }) => {
  useFonts()
  return (
    <LangContext.Provider value={lang}>
      <AbsoluteFill style={{ background: C.bg }} lang={lang}>
        {SHOTS.map((s, i) => {
          const Comp = COMPONENTS[s.name]
          // a shot stays on underneath while the next one dissolves over it
          const tail = SHOTS[i + 1]?.enter === 'dissolve' ? DISSOLVE : 0
          return (
            <Sequence key={s.name} from={s.from} durationInFrames={s.dur + tail} name={s.name}>
              <Dissolve on={s.enter === 'dissolve'}>
                <Comp />
              </Dissolve>
            </Sequence>
          )
        })}
        {SHOTS.filter((s) => s.enter === 'wipe').map((s) => (
          <Sequence key={s.name} from={s.from - WIPE / 2} durationInFrames={WIPE} name={`wipe to ${s.name}`}>
            <Wipe dur={WIPE} />
          </Sequence>
        ))}
      </AbsoluteFill>
    </LangContext.Provider>
  )
}
