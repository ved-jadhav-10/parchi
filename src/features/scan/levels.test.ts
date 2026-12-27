import { describe, expect, it } from 'vitest'
import { levels } from './levels'

const histogram = (...bins: [grey: number, pixels: number][]) => {
  const seen = new Uint32Array(256)
  for (const [grey, pixels] of bins) seen[grey] += pixels
  return seen
}

describe('contrast levels', () => {
  it('keeps the ink when it is under 0.2% of a mostly blank page', () => {
    const page = histogram([30, 1_000], [120, 800], [252, 4_000], [255, 994_200])
    expect(levels(page)).toEqual({ low: 30, high: 255 })
  })

  it('keeps faint ink on a large blank page', () => {
    const page = histogram([150, 1_500], [225, 3_000], [230, 995_500])
    expect(levels(page)).toEqual({ low: 150, high: 230 })
  })

  it('keeps the light letters on a mostly dark picture', () => {
    const picture = histogram([10, 500_000], [14, 498_500], [220, 1_500])
    expect(levels(picture)).toEqual({ low: 10, high: 220 })
  })

  it('ignores a few stray specks at either end', () => {
    const page = histogram([0, 3], [90, 20_000], [200, 979_994], [255, 3])
    expect(levels(page)).toEqual({ low: 90, high: 200 })
  })

  it('leaves blank paper with only noise alone', () => {
    expect(levels(histogram([246, 200], [250, 500_000], [255, 499_800]))).toEqual({ low: 0, high: 255 })
    expect(levels(histogram([255, 1_000_000]))).toEqual({ low: 0, high: 255 })
  })
})
