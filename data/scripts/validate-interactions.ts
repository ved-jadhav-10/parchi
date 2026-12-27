/**
 * Checks the curated interaction rules. Needs the cached label texts (fetch-interactions.ts).
 * Run: node --experimental-strip-types data/scripts/validate-interactions.ts
 */
import { existsSync, readFileSync } from 'node:fs'
import { builtRules, cachePath, normalise, path, readJson, readClasses, readLabels, readRules } from './lib-interactions.ts'

const rules = readRules()
const ingredients = readJson('public/data/ingredients.json').ingredients
const keyOfUrl = new Map(Object.entries(readLabels()).map(([key, l]) => [l.url, key]))
const texts = new Map<string, string>()
const BANNED = /\b(safe|safely|safety|approved|no interactions?|stop|start)\b|सुरक्षित|मंज़ूर|मंजूर|अनुमोदित|बंद कर/i
const errors: string[] = []
const seen = new Set<string>()

/** Every quote is short, comes from a listed source and is found word for word in the cached page. */
function checkQuotes(row: { sources: { url: string }[]; evidence: { source_url: string; quote: string }[] }, bad: (message: string) => void) {
  for (const e of row.evidence) {
    if (!row.sources.some((s) => s.url === e.source_url)) bad('evidence URL is not among the sources')
    if (e.quote.split(/\s+/).length >= 25) bad(`quote of 25 words or more: ${e.quote}`)
    const key = keyOfUrl.get(e.source_url)
    if (!key) {
      bad(`no label listed for ${e.source_url}`)
      continue
    }
    if (!texts.has(key)) {
      if (!existsSync(cachePath(key))) {
        bad(`label ${key} is not cached; run fetch-interactions.ts`)
        continue
      }
      texts.set(key, normalise(readFileSync(cachePath(key), 'utf8')))
    }
    if (!texts.get(key)!.includes(normalise(e.quote))) bad(`quote not found in ${key}: ${e.quote}`)
  }
}

for (const r of rules) {
  const bad = (message: string) => errors.push(`${r.id}: ${message}`)
  if (seen.has(r.id)) bad('duplicate id')
  seen.add(r.id)
  const all = [...r.a, ...r.b, ...(r.c ?? [])]
  if (!r.a.length || !r.b.length) bad('empty side')
  for (const id of all) if (!(id in ingredients)) bad(`unknown ingredient ${id}`)
  for (const id of [...(r.reduces ?? []), ...(r.non_systemic ?? [])]) if (!all.includes(id)) bad(`${id} is not in the rule`)
  if (!['major', 'moderate'].includes(r.severity)) bad('severity')
  if (!['adds_effect', 'reduces_effect', 'raises_level', 'contraindicated'].includes(r.kind)) bad('kind')
  if ((r.kind === 'reduces_effect') !== !!r.reduces?.length) bad('reduces goes with reduces_effect')
  if (r.reviewed !== false || !/^\d{4}-\d{2}-\d{2}$/.test(r.checked_on)) bad('reviewed / checked_on')
  if (!r.effect.en.trim() || !/[\u0900-\u097f]/.test(r.effect.hi)) bad('effect text in both languages')
  for (const text of [r.effect.en, r.effect.hi]) {
    const word = BANNED.exec(text)?.[0]
    if (word) bad(`banned wording "${word}"`)
  }
  if (!r.sources.length || r.sources.some((s) => !s.url.startsWith('https://') || !s.label)) bad('sources need a label and an https URL')
  const covered = new Set(r.evidence.flatMap((e) => e.covers))
  const missing = all.filter((id) => !covered.has(id))
  if (missing.length) bad(`no quote covers ${missing.join(', ')}`)
  checkQuotes(r, bad)
}

const classes = readClasses()
const knownClasses = new Set(Object.values(ingredients as Record<string, { classes?: string[] }>).flatMap((i) => i.classes ?? []))
for (const c of classes) {
  const bad = (message: string) => errors.push(`class ${c.class}: ${message}`)
  if (!knownClasses.has(c.class)) bad('unknown class')
  if (!c.sources.length || c.sources.some((s) => !s.url.startsWith('https://') || !s.label)) bad('sources need a label and an https URL')
  checkQuotes(c, bad)
}

const built = path('public/data/interaction_rules.json')
if (!existsSync(built) || readFileSync(built, 'utf8') !== builtRules(rules, classes)) errors.push('interaction_rules.json is out of date; run build-interactions.ts')

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`${rules.length} interaction rules and ${classes.length} classes checked against ${texts.size} sources`)
