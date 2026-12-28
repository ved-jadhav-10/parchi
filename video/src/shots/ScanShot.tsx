import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { useFilm } from '../context'
import { PageCam, topAt, type CamKey } from '../lib/PageCam'
import { Caption } from '../lib/ui'

const ZOOM = 2.1
const CUT = 60

/** The made-up bill, read by the app: every name starts unticked and is ticked one by one. */
export const ScanShot: React.FC = () => {
  const f = useCurrentFrame()
  const { lang, t, shot } = useFilm()
  const top = shot('scan-0')
  const dialog = top.dialog[0]
  // the dialog's foot, with the button that counts the ticks, sits just above the caption
  const foot: CamKey = { frame: CUT, cx: 640, cy: dialog.y + dialog.h - (880 - 540) / ZOOM, zoom: ZOOM }
  const first = f < 36 ? 'scan-0' : f < 48 ? 'scan-1' : 'scan-2'
  const second = f < 70 ? 'scan-2b' : f < 80 ? 'scan-3' : 'scan-4'
  const cam = (name: string, keys: CamKey[]) => <PageCam src={`textures/${lang}/${name}.jpg`} pageH={top.pageH} keys={keys} />
  return (
    <AbsoluteFill>
      {f < CUT
        ? // the top of the dialog, then down to the first two names, where the camera rests
          cam(first, [topAt(0, dialog, ZOOM, 30, 640), topAt(10, dialog, ZOOM, 30, 640), topAt(28, top.scanItems[0], ZOOM, 56, 640)])
        : // the dialog scrolled down to the other two names, as it does in the app
          cam(second, [foot, { ...foot, frame: 110 }])}
      {/* only once the camera has stopped, so it never covers a moving row */}
      <Caption from={30} to={101}>{t.scan}</Caption>
    </AbsoluteFill>
  )
}
