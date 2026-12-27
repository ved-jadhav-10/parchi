// Where black and white should fall when a grey picture's contrast is stretched.

/**
 * The share of pixels at each end that may be clipped, as stray specks. It has to stay far below the
 * share of a page that is ink: a few lines on a large blank page are well under 1%.
 */
const SPECK_SHARE = 0.00005
/** A narrower range than this is blank paper and camera noise, which stretching would only magnify. */
const MIN_RANGE = 32

/** `seen[g]` is the number of pixels of grey `g`. Returns the greys to become black and white. */
export function levels(seen: ArrayLike<number>): { low: number; high: number } {
  let total = 0
  for (let g = 0; g < 256; g++) total += seen[g]
  const edge = total * SPECK_SHARE
  let low = 0
  let high = 255
  for (let n = 0; low < 255 && (n += seen[low]) <= edge; ) low++
  for (let n = 0; high > 0 && (n += seen[high]) <= edge; ) high--
  return high - low < MIN_RANGE ? { low: 0, high: 255 } : { low, high }
}
