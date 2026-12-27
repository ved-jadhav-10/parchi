/**
 * Checks public/data/compounds.json. Exits 1 on any error.
 * Run: node --experimental-strip-types data/scripts/validate-compounds.ts
 */
import { OUTPUT, loadTargets, readJson } from './compounds-lib.ts'

/** IUPAC standard atomic weights; mass number of the longest-lived isotope where there is none. */
const MASS: Record<string, number> = {
  H: 1.008, He: 4.0026, Li: 6.94, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Na: 22.99,
  Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078,
  Ti: 47.867, V: 50.942, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546,
  Zn: 65.38, Ga: 69.723, As: 74.922, Se: 78.971, Br: 79.904, Sr: 87.62, Zr: 91.224, Mo: 95.95,
  Tc: 98, Ag: 107.87, Sn: 118.71, Sb: 121.76, I: 126.9, Ba: 137.33, La: 138.91, Gd: 157.25,
  Pt: 195.08, Au: 196.97, Hg: 200.59, Bi: 208.98,
}

/** Weight from a Hill formula such as "C8H9NO2" or "C4H4O6.Ca-2". Null if it does not parse. */
function weigh(formula: string): number | null {
  let total = 0
  for (const part of formula.split('.')) {
    const body = part.replace(/[+-]\d*$/, '')
    const [, count, atoms] = body.match(/^(\d*)(.*)$/)!
    if (!/^([A-Z][a-z]?\d*)+$/.test(atoms)) return null
    for (const [, el, n] of atoms.matchAll(/([A-Z][a-z]?)(\d*)/g)) {
      if (!(el in MASS)) return null
      total += MASS[el] * Number(n || 1) * Number(count || 1)
    }
  }
  return total
}

const { schema, source, compounds } = readJson(OUTPUT)
const targets = loadTargets()
const errors: string[] = []
if (schema !== 1) errors.push('schema must be 1')
if (!source?.url || !source.fetched_on) errors.push('source is incomplete')
for (const t of targets) if (!compounds[t.id]) errors.push(`${t.id}: no entry`)
const known = new Set(targets.map(t => t.id))
const counts: Record<string, number> = {}, curated: Record<string, number> = {}
for (const [id, e] of Object.entries<any>(compounds)) {
  if (!known.has(id)) errors.push(`${id}: unknown ingredient`)
  counts[e.kind] = (counts[e.kind] ?? 0) + 1
  if (targets.find(t => t.id === id)?.curated) curated[e.kind] = (curated[e.kind] ?? 0) + 1
  if (e.kind === 'compound') {
    const w = weigh(e.formula)
    if (!Number.isInteger(e.cid) || e.cid <= 0) errors.push(`${id}: bad cid`)
    if (w === null) errors.push(`${id}: formula does not parse: ${e.formula}`)
    else if (!(Math.abs(w - e.weight) / e.weight <= 0.005)) errors.push(`${id}: ${e.formula} weighs ${w.toFixed(2)}, listed ${e.weight}`)
  } else if (!['mixture', 'biologic', 'not_found'].includes(e.kind) || !e.reason) {
    errors.push(`${id}: bad kind or missing reason`)
  }
}
console.log('all', counts)
console.log('curated', curated)
for (const e of errors) console.log('ERROR', e)
console.log(`${errors.length} errors`)
if (errors.length) process.exitCode = 1
