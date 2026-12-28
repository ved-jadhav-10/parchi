import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion'
import { C, ease } from '../tokens'
import type { Box } from '../context'

/** (cx, cy) is the page point, in CSS px, at the middle of the frame; zoom is output px per CSS px. */
export type CamKey = { frame: number; cx: number; cy: number; zoom: number }

export const PAGE_W = 1280
/** The middle of the list column, which every close-up of the list is centred on. */
export const LIST_X = 864

/** Camera key that puts the top of `b` at `top` px from the top of the frame. */
export const topAt = (frame: number, b: Box, zoom: number, top: number, cx = LIST_X): CamKey => ({
  frame,
  cx,
  cy: b.y + (540 - top) / zoom,
  zoom,
})
export const whole = (frame: number): CamKey => ({ frame, cx: 640, cy: 360, zoom: 1.5 })

const camAt = (frame: number, keys: CamKey[]) => {
  let a = keys[0]
  let b = keys[keys.length - 1]
  if (frame <= a.frame) return a
  if (frame >= b.frame) return b
  for (let i = 0; i < keys.length - 1; i++) {
    if (frame >= keys[i].frame && frame <= keys[i + 1].frame) {
      a = keys[i]
      b = keys[i + 1]
      break
    }
  }
  const t = interpolate(frame, [a.frame, b.frame], [0, 1], { easing: ease.inOut })
  const mix = (x: number, y: number) => x + (y - x) * t
  return { frame, cx: mix(a.cx, b.cx), cy: mix(a.cy, b.cy), zoom: mix(a.zoom, b.zoom) }
}

/** A pan and zoom over a capture of the app. Children are positioned in page CSS px. */
export const PageCam: React.FC<{ src: string; pageH: number; keys: CamKey[]; children?: React.ReactNode }> = ({ src, pageH, keys, children }) => {
  const { cx, cy, zoom } = camAt(useCurrentFrame(), keys)
  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: C.bg }}>
      <div style={{ position: 'absolute', width: PAGE_W, height: pageH, transformOrigin: '0 0', transform: `translate(${960 - cx * zoom}px, ${540 - cy * zoom}px) scale(${zoom})` }}>
        <Img key={src} src={staticFile(src)} style={{ position: 'absolute', width: PAGE_W, height: pageH }} />
        {children}
      </div>
    </AbsoluteFill>
  )
}
