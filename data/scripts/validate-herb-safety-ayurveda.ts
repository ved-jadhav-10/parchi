// Checks data/curated/ayurveda/safety.json and safety_evidence.csv.
// Also lists what each hazard matches, to spot false positives.
// Run: node --experimental-strip-types data/scripts/validate-herb-safety-ayurveda.ts
import { readFileSync } from 'node:fs'

interface Localized { en: string; hi: string }
interface Source { label: string; url: string }
interface Herb {
  common: string[]; serious: string[]; careful: string[]
  evidence: Record<string, string>; sources: Source[]; reviewed: boolean; no_data?: boolean
  /** term -> the only form of the plant the claim is about; recipes without that form do not show it */
  only_form?: Record<string, string>
}
interface Rule {
  id: string; herbs: string[]; with: { ingredients: string[]; classes: string[] }
  effect: Localized; advice: Localized; evidence: string; sources: Source[]; reviewed: boolean
}
interface Match { herbs?: string[]; elements?: string[]; names?: string[]; latin?: string[]; contains_alcohol?: boolean }
interface Hazard { id: string; match: Match; notice: Localized; evidence: string; sources: Source[] }
interface Part { name: Localized | string; herb?: string | null; latin?: string; element?: string; form?: string }
interface Entry { ingredients?: Part[]; minerals?: Part[]; contains_alcohol?: boolean }

const root = new URL('../../', import.meta.url)
const text = (path: string) => readFileSync(new URL(path, root), 'utf8')
const json = (path: string) => JSON.parse(text(path))

const safety: { terms: Record<string, Localized>; herbs: Record<string, Herb>; rules: Rule[]; hazards: Hazard[] } =
  json('data/curated/ayurveda/safety.json')
const herbIds = Object.keys(json('data/curated/ayurveda/herbs.json'))
const ingredients: Record<string, { class?: string; classes?: string[] }> =
  json('public/data/ingredients.json').ingredients
const classes = new Set(Object.values(ingredients).flatMap((i) => [i.class, ...(i.classes ?? [])]))

const errors: string[] = []
const GRADES = ['established', 'limited']
// "safe" also catches "unsafe" and "safety", which is intended.
const BANNED = /safe|approved|no interactions?|सुरक्षित/i

function checkText(where: string, value: Localized | undefined) {
  if (!value?.en?.trim() || !value.hi?.trim()) errors.push(`${where}: en and hi are both required`)
  else if (!/\p{Script=Devanagari}/u.test(value.hi)) errors.push(`${where}: hi has no Devanagari`)
  if (BANNED.test(`${value?.en} ${value?.hi}`)) errors.push(`${where}: banned word`)
}

/** One CSV line into cells; quoted cells may hold commas and doubled quotes. */
function cells(line: string): string[] {
  return [...line.matchAll(/("(?:[^"]|"")*"|[^",]*)(,|$)/g)]
    .map((m) => (m[1].startsWith('"') ? m[1].slice(1, -1).replace(/""/g, '"') : m[1]))
}

const [header, ...lines] = text('data/curated/ayurveda/safety_evidence.csv').trim().split(/\r?\n/)
if (header !== 'id,claim,source_url,quote,checked_on') errors.push('evidence: wrong header')
const evidence = new Map<string, Set<string>>()
for (const line of lines) {
  const [id, claim, url, quote, date] = cells(line)
  if (!claim || !quote || !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push(`evidence ${id}: incomplete row`)
  if (quote?.split(/\s+/).length >= 25) errors.push(`evidence ${id}: quote is 25 words or more`)
  if (!evidence.has(id)) evidence.set(id, new Set())
  evidence.get(id)!.add(url)
}

const claimed = new Set<string>()
/** Every claim needs a row, and its rows and sources must point at the same pages. */
function checkSources(where: string, ids: string[], sources: Source[]) {
  const urls = new Set(sources.map((s) => s.url))
  if (!urls.size) errors.push(`${where}: no source`)
  for (const s of sources) {
    if (!s.url.startsWith('https://')) errors.push(`${where}: source is not https (${s.url})`)
    if (!s.label?.trim()) errors.push(`${where}: source has no label`)
    if (BANNED.test(s.label)) errors.push(`${where}: banned word in source label (${s.label})`)
  }
  const proven = new Set<string>()
  for (const id of ids) {
    claimed.add(id)
    const rows = evidence.get(id)
    if (!rows) errors.push(`${where}: no evidence row for ${id}`)
    for (const url of rows ?? []) {
      proven.add(url)
      if (!urls.has(url)) errors.push(`${where}: evidence url not among sources (${url})`)
    }
  }
  for (const url of urls) if (!proven.has(url)) errors.push(`${where}: source without evidence row (${url})`)
}

for (const [id, term] of Object.entries(safety.terms)) {
  if (!/^[a-z]+(_[a-z]+)*$/.test(id)) errors.push(`term ${id}: not snake_case`)
  checkText(`term ${id}`, term)
}

for (const id of herbIds) if (!safety.herbs[id]) errors.push(`herb ${id}: no safety entry`)
for (const [id, h] of Object.entries(safety.herbs)) {
  if (!herbIds.includes(id)) errors.push(`herb ${id}: not in herbs.json`)
  const terms = [...h.common, ...h.serious, ...h.careful]
  if (h.reviewed !== false) errors.push(`herb ${id}: reviewed must be false`)
  for (const [t, form] of Object.entries(h.only_form ?? {})) {
    if (!terms.includes(t)) errors.push(`herb ${id}: only_form names a term it does not list (${t})`)
    if (form !== 'oil') errors.push(`herb ${id}: unknown form ${form}`)
  }
  if (h.no_data) {
    if (terms.length) errors.push(`herb ${id}: no_data but has terms`)
    continue
  }
  if (!terms.length) errors.push(`herb ${id}: empty without no_data`)
  if (new Set(terms).size !== terms.length) errors.push(`herb ${id}: a term is listed twice`)
  for (const t of terms) {
    if (!safety.terms[t]) errors.push(`herb ${id}: unknown term ${t}`)
    if (!GRADES.includes(h.evidence[t])) errors.push(`herb ${id}: no evidence grade for ${t}`)
  }
  checkSources(`herb ${id}`, terms.map((t) => `herb.${id}.${t}`), h.sources)
}

const seen = new Set<string>()
function unique(id: string) {
  if (seen.has(id)) errors.push(`${id}: duplicate id`)
  seen.add(id)
}

for (const r of safety.rules) {
  const where = `rule.${r.id}`
  unique(where)
  for (const h of r.herbs) if (!herbIds.includes(h)) errors.push(`${where}: unknown herb ${h}`)
  for (const i of r.with.ingredients) if (!ingredients[i]) errors.push(`${where}: unknown ingredient ${i}`)
  for (const c of r.with.classes) if (!classes.has(c)) errors.push(`${where}: unknown class ${c}`)
  if (!r.with.ingredients.length && !r.with.classes.length) errors.push(`${where}: matches no medicine`)
  if (!GRADES.includes(r.evidence)) errors.push(`${where}: bad evidence grade`)
  if (r.reviewed !== false) errors.push(`${where}: reviewed must be false`)
  checkText(`${where} effect`, r.effect)
  checkText(`${where} advice`, r.advice)
  if (!r.advice.en.startsWith('Tell your doctor or pharmacist that you take both')) errors.push(`${where}: advice wording`)
  checkSources(where, [where], r.sources)
}

const entries: [string, Entry][] = ['formulations', 'products'].flatMap((table) =>
  Object.entries(json(`data/curated/ayurveda/${table}.json`) as Record<string, Entry>))

function matches(m: Match, entry: Entry): string[] {
  const found: string[] = []
  if (m.contains_alcohol && entry.contains_alcohol) found.push('fermented')
  for (const p of [...(entry.ingredients ?? []), ...(entry.minerals ?? [])]) {
    const name = typeof p.name === 'string' ? p.name : p.name.en
    if (
      m.herbs?.includes(p.herb ?? '') ||
      m.elements?.includes(p.element ?? '') ||
      m.names?.some((n) => name.toLowerCase().startsWith(n)) ||
      m.latin?.some((l) => p.latin?.startsWith(l))
    ) found.push(name)
  }
  return found
}

// A recipe that lists the oil has to say so, or oil-only claims would be left out of it.
for (const [id, entry] of entries) {
  for (const p of [...(entry.ingredients ?? []), ...(entry.minerals ?? [])]) {
    const name = typeof p.name === 'string' ? p.name : p.name.en
    if (safety.herbs[p.herb ?? '']?.only_form && /\boil\b/i.test(name) && p.form !== 'oil') errors.push(`${id}: ${name} needs "form": "oil"`)
  }
}

for (const h of safety.hazards) {
  const where = `hazard.${h.id}`
  unique(where)
  for (const herb of h.match.herbs ?? []) if (!herbIds.includes(herb)) errors.push(`${where}: unknown herb ${herb}`)
  if (!GRADES.includes(h.evidence)) errors.push(`${where}: bad evidence grade`)
  checkText(where, h.notice)
  checkSources(where, [where], h.sources)
  console.log(where)
  for (const [id, entry] of entries) {
    const found = matches(h.match, entry)
    if (found.length) console.log(`  ${id}: ${found.join('; ')}`)
  }
}

for (const id of evidence.keys()) if (!claimed.has(id)) errors.push(`evidence ${id}: no claim uses it`)

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`herb safety data OK (${claimed.size} claims, ${lines.length} evidence rows)`)
