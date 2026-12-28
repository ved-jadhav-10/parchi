import { AbsoluteFill } from 'remotion'
import { useFilm } from '../context'
import { PageCam, topAt, whole, type CamKey } from '../lib/PageCam'
import { Caption } from '../lib/ui'
import { C } from '../tokens'

/** One capture of the whole list, four names long; each shot below is a camera move over it. */
const List: React.FC<{ keys: CamKey[]; children?: React.ReactNode; cover?: React.ReactNode }> = ({ keys, children, cover }) => {
  const { lang, shot } = useFilm()
  return (
    <AbsoluteFill>
      <PageCam src={`textures/${lang}/full.jpg`} pageH={shot('full').pageH} keys={keys}>
        {cover}
      </PageCam>
      {children}
    </AbsoluteFill>
  )
}

/** Dolo 650's contents, down to Sinarest's three ingredients, then its side effects. */
export const InsideShot: React.FC = () => {
  const { t, shot } = useFilm()
  const { items, fx } = shot('full')
  return (
    <List
      keys={[
        // from the whole screen, where the typing left off, in to the first card
        whole(0),
        topAt(24, items[0], 2.48, 30),
        topAt(40, items[0], 2.52, 30),
        topAt(60, items[1], 2.4, 44),
        topAt(74, items[1], 2.42, 44),
        topAt(96, fx[1], 2.28, 40),
        topAt(136, fx[1], 2.32, 34),
      ]}
    >
      <Caption from={16} to={80}>{t.contents}</Caption>
      <Caption from={86} to={124}>{t.sideEffects}</Caption>
    </List>
  )
}

/** The two findings of "Taken together". */
export const TogetherShot: React.FC = () => {
  const { t, shot } = useFilm()
  const { together, findings } = shot('full')
  return (
    <List
      keys={[
        topAt(0, together[0], 2.52, 36),
        topAt(40, together[0], 2.58, 30),
        topAt(58, findings[1], 2.42, 36),
        topAt(115, findings[1], 2.46, 30),
      ]}
    >
      <Caption from={10} to={94}>{t.together}</Caption>
    </List>
  )
}

export const AyurvedaShot: React.FC = () => {
  const { t, shot } = useFilm()
  const { items } = shot('full')
  return (
    <List keys={[topAt(0, items[3], 2.3, 40), topAt(64, items[3], 2.38, 24)]}>
      <Caption from={6} to={49}>{t.ayurveda}</Caption>
    </List>
  )
}

/** The app's own words about saving: the list stays on this device. */
export const PromiseShot: React.FC = () => {
  const { t, shot } = useFilm()
  const { save } = shot('full')
  return (
    <List
      keys={[topAt(0, save[0], 2.4, 470), topAt(64, save[0], 2.55, 460)]}
      // the page's footer starts left of the list and would be cut mid-sentence, so it stays out of this close-up
      cover={<div style={{ position: 'absolute', left: 0, top: save[0].y + save[0].h + 14, width: 1280, height: 600, background: C.bg }} />}
    >
      <Caption from={6} to={52}>{t.promise}</Caption>
    </List>
  )
}
