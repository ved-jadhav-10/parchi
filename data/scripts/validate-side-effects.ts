/**
 * Checks side_effects.json against the curated evidence and the cached source text. Exits 1 on error.
 * Quotes can only be verified where the cache from fetch-labels.ts is present.
 * Run: node --experimental-strip-types data/scripts/validate-side-effects.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, readCsv, readJson } from './compounds-lib.ts'
import { FIELDS, SIDE_DIR, splitKey, squash, type Doc } from './side-effects-lib.ts'
import { fdaDoc, nhsDoc, nhsPage, otherDoc, pvpiDoc } from './label-text.ts'

const data = readJson(join(ROOT, 'public', 'data', 'side_effects.json'))
const info = readJson(join(ROOT, 'public', 'data', 'ingredients.json')).ingredients
const evidence = readCsv(join(SIDE_DIR, 'evidence.csv'))
const errors: string[] = []
const fail = (m: string) => errors.push(m)

if (data.schema !== 1) fail('schema must be 1')
for (const [id, t] of Object.entries<any>(data.terms)) {
  if (!/^[a-z0-9_]+$/.test(id) || !t.en || !/[\u0900-\u097F]/.test(t.hi ?? '')) fail(`term ${id}: bad id or missing English/Devanagari`)
  if (/\b(safe|approved)\b|सुरक्षित/i.test(`${t.en} ${t.hi}`)) fail(`term ${id}: banned word`)
}
for (const id of Object.keys(info).filter(i => info[i].curated)) if (!data.items[id]) fail(`${id}: curated ingredient without an entry`)

const rows = new Set(evidence.map(e => `${e.id}|${e.field}|${e.term}`))
const listed = new Set<string>()
for (const [id, item] of Object.entries<any>(data.items)) {
  const key = splitKey(id)
  if (!info[key.id]) fail(`${id}: unknown ingredient`)
  if (key.route && item.route) fail(`${id}: the route is in the key`)
  const total = FIELDS.reduce((n, f) => n + item[f].length, 0)
  if (!!item.no_data !== (total === 0)) fail(`${id}: no_data must be set exactly when there are no terms`)
  if (total && !item.sources.length) fail(`${id}: no source`)
  if (item.reviewed !== false) fail(`${id}: reviewed must be false`)
  for (const s of item.sources) if (!s.label || !s.url.startsWith('https://')) fail(`${id}: bad source ${s.url}`)
  for (const term of item.common) if (item.serious.includes(term)) fail(`${id} ${term}: in both common and serious`)
  // shown under "Get medical help if you notice": pregnancy risks belong in careful
  if (item.serious.includes('birth_harm')) fail(`${id}: birth_harm belongs in careful (for_pregnancy)`)
  for (const field of FIELDS) {
    if (item[field].length > { common: 6, serious: 8, careful: 9 }[field as 'common' | 'serious' | 'careful'] || new Set(item[field]).size !== item[field].length) fail(`${id} ${field}: too many or repeated`)
    for (const term of item[field]) {
      const key = `${id}|${field}|${term}`
      listed.add(key)
      if (!data.terms[term]) fail(`${id}: unknown term ${term}`)
      if (!rows.has(key)) fail(`${id} ${field} ${term}: no evidence`)
    }
  }
}

const routes = new Map(
  readFileSync(join(SIDE_DIR, 'picks.txt'), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#'))
    .map(l => [l.split('|')[0], l.split('|')[1].split(':')]),
)
const patterns = new Map(
  readFileSync(join(SIDE_DIR, 'patterns.txt'), 'utf8').split(/\r?\n/).filter(Boolean)
    .map(l => { const [id, , , ...re] = l.split('|'); return [id, re.join('|')] }),
)
const docs = new Map<string, Doc[]>()
let verified = 0, uncached = 0
for (const e of evidence) {
  if (!listed.has(`${e.id}|${e.field}|${e.term}`)) fail(`evidence without a listed term: ${e.id} ${e.term}`)
  if (e.quote.split(' ').length >= 25) fail(`${e.id} ${e.term}: quote is 25 words or more`)
  if (!new RegExp(e.anchor?.replace(/~/g, '|') || patterns.get(e.term)!, 'i').test(e.quote)) fail(`${e.id} ${e.term}: quote does not contain it`)
  if (!data.items[e.id]?.sources.some((s: any) => s.url === e.source_url)) fail(`${e.id} ${e.term}: source not listed on the item`)
  let found = docs.get(e.id)
  const key = splitKey(e.id)
  const name = info[key.id].name
  if (!found) docs.set(e.id, (found = [nhsDoc(e.id), fdaDoc(key.id, name, routes.get(e.id)?.[1], routes.get(e.id)?.[2], !!key.route), otherDoc(e.id, name), nhsPage(e.id, 'faq'), nhsPage(e.id, 'about'), pvpiDoc(e.id, name)].filter(d => !!d)))
  const doc = found.find(d => d.url === e.source_url)
  if (!doc) uncached++
  else if (Object.values(doc.sections).some(text => squash(text).includes(e.quote))) verified++
  else fail(`${e.id} ${e.term}: quote not found in cached source`)
}
const withData = Object.values<any>(data.items).filter(i => !i.no_data).length
console.log(`${withData} items with data, ${Object.keys(data.items).length - withData} no_data, ${verified} quotes verified, ${uncached} not verifiable (no cache)`)
for (const e of errors.slice(0, 40)) console.log('ERROR', e)
console.log(`${errors.length} errors`)
if (errors.length) process.exitCode = 1
