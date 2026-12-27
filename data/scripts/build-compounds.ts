/**
 * Turns the PubChem cache and the curated tables into public/data/compounds.json. No network.
 * Run: node --experimental-strip-types data/scripts/build-compounds.ts
 * `--review` also lists records not tied to our name by the PubChem title, and salt or ion forms.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { OUTPUT, cacheCid, cacheName, curatedCsv, findMatch, loadTargets, readJson, type Props } from './compounds-lib.ts'

type Entry =
  | { cid: number; formula: string; weight: number; kind: 'compound' }
  | { kind: 'mixture' | 'biologic' | 'not_found'; reason: string }

const kinds = new Map(curatedCsv('compound_kinds.csv').map(r => [r.id, r]))
const overrides = new Map(curatedCsv('compound_overrides.csv').map(r => [r.id, r]))
const review: string[] = []
const fetched: string[] = []

const compound = (p: Props): Entry =>
  ({ cid: p.CID, formula: p.MolecularFormula, weight: Number(p.MolecularWeight), kind: 'compound' })

const entries = loadTargets().map((t): [string, Entry] => {
  const fixed = overrides.get(t.id) ?? kinds.get(t.id)
  if (fixed?.cid) {
    const record = readJson(cacheCid(Number(fixed.cid)))
    fetched.push(record.fetched_on)
    return [t.id, compound(record.body.PropertyTable.Properties[0])]
  }
  if (fixed) return [t.id, { kind: fixed.kind as 'mixture', reason: fixed.reason }]
  const m = findMatch(t)
  if (!m) return [t.id, { kind: 'not_found', reason: 'No PubChem record with a formula under this name' }]
  const p = m.props
  const flags = [
    m.via !== 'title' && `via ${m.via}`,
    m.candidates.length > 1 && `${m.candidates.length} CIDs`,
    /[.+-]/.test(p.MolecularFormula) && 'salt/ion/multi-part',
  ].filter(Boolean)
  if (flags.length) review.push(`${t.id}${t.curated ? '*' : ''} | q=${m.query} | ${p.CID} ${p.Title} ${p.MolecularFormula} | ${flags.join(', ')}`)
  if (m.via === 'none') return [t.id, { kind: 'not_found', reason: 'PubChem search result could not be confirmed as this ingredient' }]
  fetched.push(readJson(cacheName(m.query)).fetched_on)
  return [t.id, compound(p)]
})

const out = {
  schema: 1,
  source: {
    name: 'PubChem',
    url: 'https://pubchem.ncbi.nlm.nih.gov/',
    licence: 'Public domain',
    fetched_on: fetched.sort().at(-1) ?? '',
  },
  compounds: Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : 1))),
}
if (!existsSync(dirname(OUTPUT))) mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, JSON.stringify(out, null, 1) + '\n')
console.log(`wrote ${entries.length} entries`)
if (process.argv.includes('--review')) console.log(review.join('\n'))
