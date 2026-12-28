/**
 * Turns data/curated/side-effects/picks.txt (the hand-made choice of terms for each ingredient) into
 * items.json and evidence.csv, taking each quote verbatim from the cached source. Needs the cache
 * filled by fetch-labels.ts. Fails on a term whose quote cannot be found.
 * Run: node --experimental-strip-types data/scripts/curate-side-effects.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, readCsv, readJson } from './compounds-lib.ts'
import { FIELDS, SIDE_DIR, rankIngredients, splitKey, squash, type Doc, type Field } from './side-effects-lib.ts'
import { fdaDoc, nhsDoc, nhsPage, otherDoc, pvpiDoc } from './label-text.ts'

const info = readJson(join(ROOT, 'public', 'data', 'ingredients.json')).ingredients
const lines = (name: string) => readFileSync(join(SIDE_DIR, name), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#'))
const patterns = new Map<string, string>()
const terms: Record<string, { en: string; hi: string }> = {}
for (const line of lines('patterns.txt')) {
  const [id, en, hi, ...re] = line.split('|')
  terms[id] = { en, hi }
  patterns.set(id, re.join('|'))
}

const SECTIONS: Record<Doc['type'], Record<Field, string[]>> = {
  nhs: { common: ['common'], serious: ['serious', 'careful', 'common'], careful: ['careful'] },
  openfda: { common: ['adverse'], serious: ['boxed', 'warnings', 'contraindications', 'adverse', 'careful'], careful: ['contraindications', 'boxed', 'warnings', 'careful', 'populations'] },
  other: { common: ['adverse'], serious: ['warnings', 'contraindications', 'adverse'], careful: ['contraindications', 'warnings', 'careful'] },
}
const NEGATED = /no (cases|evidence|clinically|significant|difference)|not (been )?(observed|associated|reported)|(similar|comparable) (to|with|frequency)[^.]*placebo|overdos/i

/** Up to 24 words of `text` holding the match. */
function window(text: string, re: RegExp): string {
  const words = squash(text).split(' ')
  if (words.length <= 24) return words.join(' ')
  const joined = words.join(' ')
  const at = joined.slice(0, joined.search(re)).split(' ').length - 1
  const start = Math.max(0, Math.min(at - 12, words.length - 24))
  return words.slice(start, start + 24).join(' ')
}

function quote(doc: Doc, field: Field, re: RegExp, anchored: boolean): string | null {
  for (const name of SECTIONS[doc.type][field]) {
    // a section about animals and breast milk too: read only where the pick says which words to look for
    if (name === 'populations' && !anchored) continue
    const text = doc.sections[name] ?? ''
    let parts = doc.type === 'nhs' ? text.split('\n') : text.split(/(?<=[.;•·▪])\s+/)
    // in a label, start where it says which effects are common
    if (field === 'common' && doc.type === 'openfda') {
      const from = parts.findIndex(p => /most (common|frequent)|incidence|≥|greater than/i.test(p))
      if (from > 0) parts = [...parts.slice(from), ...parts.slice(0, from)]
    }
    const hit = parts.find(p => re.test(p) && (field === 'careful' || !NEGATED.test(window(p, re))))
    if (hit) return window(hit, re)
  }
  return null
}

const WEIGHT = ['pregnancy', 'children', 'drug_allergy', 'blood_clot', 'cancer', 'smoking', 'heart', 'kidney', 'liver', 'bleeding', 'stomach_ulcer', 'asthma', 'mental_health',
  'epilepsy', 'myasthenia', 'glaucoma', 'prostate', 'blood_pressure', 'diabetes', 'thyroid', 'infection', 'older', 'breastfeeding', 'alcohol', 'driving'].map(t => `for_${t}`)
const today = new Date().toISOString().slice(0, 10)
const checked = new Map(readCsv(join(SIDE_DIR, 'evidence.csv')).map(e => [`${e.id}|${e.field}|${e.term}|${e.quote}`, e.checked_on]))
const items: Record<string, any> = {}
const evidence: string[][] = []
const problems: string[] = []
for (const line of lines('picks.txt')) {
  const [id, source, route, ...lists] = line.split('|')
  const key = splitKey(id)
  if (!info[key.id]) throw new Error(`unknown ingredient ${id}`)
  if (key.route && route) throw new Error(`${id}: the route is in the key`)
  // a label is named by its set id where the best scored one is for another product than the route says
  const [src, fdaRoute, setId] = source.split(':')
  const name = info[key.id].name
  const docs: Record<string, Doc | null> = {}
  const doc = (kind: string) =>
    (kind in docs ? docs[kind] : (docs[kind] = kind === 'n' ? nhsDoc(id) : kind === 'f' ? fdaDoc(key.id, name, fdaRoute, setId, !!key.route) : kind === 'q' ? nhsPage(id, 'faq') : kind === 'a' ? nhsPage(id, 'about') : kind === 'p' ? pvpiDoc(id, name) : otherDoc(id, name)))
  const item: any = { common: [], serious: [], careful: [] }
  if (route) item.route = route
  const used = new Map<string, string>()
  FIELDS.forEach((field, i) => {
    // term, optionally "!x" for another source and "@regex" for the words to look for
    for (const [, name, other, anchor] of (lists[i] ?? '').matchAll(/(\w+)(?:!([nfoqap]))?(?:@(?:"([^"]*)"))?/g)) {
      const term = field === 'careful' ? `for_${name}` : name
      const id2 = patterns.has(term) ? term : name
      if (!patterns.has(id2)) { problems.push(`${id}: unknown term ${term}`); continue }
      if (item[field].includes(id2)) continue
      const d = doc(other ?? src)
      const found = d && quote(d, field, new RegExp(anchor?.replace(/~/g, '|') ?? patterns.get(id2)!, 'i'), !!anchor)
      if (!found) { problems.push(`${id} ${field} ${id2}: ${d ? 'no quote' : 'no document'}`); continue }
      if (field !== 'careful' && item[field].length === (field === 'serious' ? 8 : 6)) { problems.push(`${id} ${field}: too many`); continue }
      item[field].push(id2)
      used.set(d!.url, d!.label)
      evidence.push([id, field, id2, d!.url, found, checked.get(`${id}|${field}|${id2}|${found}`) ?? today, anchor ?? ''])
    }
  })
  // one effect is shown once: under "get medical help" rather than under "common"
  for (const term of item.common.filter((t: string) => item.serious.includes(t))) {
    item.common.splice(item.common.indexOf(term), 1)
    evidence.splice(evidence.findIndex(e => e[0] === id && e[1] === 'common' && e[2] === term), 1)
  }
  // the gravest groups first; only the first nine are kept
  item.careful.sort((a: string, b: string) => WEIGHT.indexOf(a) - WEIGHT.indexOf(b))
  for (const term of item.careful.splice(9)) evidence.splice(evidence.findIndex(e => e[0] === id && e[1] === 'careful' && e[2] === term), 1)
  item.sources = [...used].map(([url, label]) => ({ label, url }))
  item.reviewed = false
  if (used.size) items[id] = item
}

// a source may have given nothing but a dropped term
for (const [id, item] of Object.entries<any>(items)) item.sources = item.sources.filter((x: any) => evidence.some(e => e[0] === id && e[3] === x.url))

const curated = Object.keys(info).filter(id => info[id].curated)
for (const id of [...rankIngredients().slice(0, 162), ...curated]) {
  items[id] ??= { common: [], serious: [], careful: [], sources: [], reviewed: false, no_data: true }
}

const sorted = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))
const csv = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
const usedTerms = new Set(evidence.map(e => e[2]))
writeFileSync(join(SIDE_DIR, 'terms.json'), JSON.stringify(sorted(Object.fromEntries(Object.entries(terms).filter(([k]) => usedTerms.has(k)))), null, 1) + '\n')
writeFileSync(join(SIDE_DIR, 'items.json'), JSON.stringify(sorted(items), null, 1) + '\n')
writeFileSync(join(SIDE_DIR, 'evidence.csv'), ['id,field,term,source_url,quote,checked_on,anchor', ...evidence.map(r => r.map(csv).join(','))].join('\n') + '\n')
console.log(`${Object.values(items).filter(i => !i.no_data).length} with data, ${Object.values(items).filter(i => i.no_data).length} without, ${evidence.length} quotes`)
for (const p of problems) console.log(p)
