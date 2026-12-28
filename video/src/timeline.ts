// The only place shot lengths live (frames at 30 fps). Wipes and dissolves derive from them.
const order = [
  ['hero', 90, 'cut'],
  ['type', 156, 'wipe'],
  // 'cut' here is one camera move: the shot opens on the picture the last one ended on
  ['inside', 126, 'cut'],
  ['together', 96, 'dissolve'],
  ['ayurveda', 51, 'dissolve'],
  ['scan', 102, 'wipe'],
  ['promise', 54, 'dissolve'],
  ['outro', 105, 'wipe'],
] as const

export type ShotName = (typeof order)[number][0]
export const SHOTS = [] as { name: ShotName; from: number; dur: number; enter: 'cut' | 'wipe' | 'dissolve' }[]
let t = 0
for (const [name, dur, enter] of order) {
  SHOTS.push({ name, from: t, dur, enter })
  t += dur
}
export const TOTAL = t
export const DISSOLVE = 10
export const WIPE = 22
