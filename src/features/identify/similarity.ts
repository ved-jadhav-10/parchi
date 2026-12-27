import { distance } from 'fastest-levenshtein'
import { doubleMetaphone } from 'double-metaphone'

export function phoneticCodes(s: string): string[] {
  if (s.length < 3) return []
  const [a, b] = doubleMetaphone(s)
  return a === b ? [a] : [a, b]
}

/** 0..1; only identical strings reach 1, and sounding alike earns a small bonus. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1
  const max = Math.max(a.length, b.length)
  if (max === 0) return 0
  let s = 1 - distance(a, b) / max
  if (Math.min(a.length, b.length) >= 3) {
    const pa = phoneticCodes(a)
    if (phoneticCodes(b).some((c) => pa.includes(c))) s += 0.07
  }
  return Math.min(s, 0.96)
}

export function trigrams(s: string): string[] {
  const p = `^${s}$`
  const out: string[] = []
  for (let i = 0; i + 3 <= p.length; i++) out.push(p.slice(i, i + 3))
  return out
}

/**
 * Edits a typist makes: a dropped, added, swapped or transposed letter each count once
 * (optimal string alignment distance; plain Levenshtein counts a transposition as two).
 */
export function typoDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}
