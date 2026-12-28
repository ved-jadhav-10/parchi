// Checks data/curated/ayurveda/. Add --urls to also request every source URL.
// Run: node --experimental-strip-types data/scripts/validate-ayurveda.ts [--urls]
import { readFileSync } from 'node:fs'

interface Localized { en: string; hi: string }
interface Source { label: string; url: string }
interface Amounted { name: Localized; amount?: string; recipe_amount?: Localized; share?: number }
interface Ingredient extends Amounted { herb: string | null }
interface Entry {
  name: Localized & string
  aliases: string[]
  sources: Source[]
  note?: Localized
  part_used?: Localized
  compounds?: { name: string; formula: string | null; cid: number | null; source_url: string }[]
  ingredients?: Ingredient[]
  minerals?: (Amounted & { element: string })[]
  amount_basis?: Localized | null
  complete?: boolean
  contains_alcohol?: boolean
  candidates?: string[]
}

const errors: string[] = []
const dir = new URL('../curated/ayurveda/', import.meta.url)

/** JSON.parse silently keeps the last of two equal keys, so look for them in the text. */
function duplicateKeys(text: string): string[] {
  const found: string[] = []
  const stack: Set<string>[] = []
  for (const m of text.matchAll(/("(?:[^"\\]|\\.)*")(\s*:)?|[{}]/g)) {
    if (m[0] === '{') stack.push(new Set())
    else if (m[0] === '}') stack.pop()
    else if (m[2]) {
      const keys = stack.at(-1)!
      if (keys.has(m[1])) found.push(m[1])
      keys.add(m[1])
    }
  }
  return found
}

function read<T>(name: string): Record<string, T> {
  const text = readFileSync(new URL(`${name}.json`, dir), 'utf8')
  for (const key of duplicateKeys(text)) errors.push(`${name}.json: duplicate key ${key}`)
  return JSON.parse(text)
}

const herbs = read<Entry>('herbs')
const tables: Record<string, Record<string, Entry>> = {
  herbs,
  formulations: read<Entry>('formulations'),
  products: read<Entry>('products'),
  ambiguous: read<Entry>('ambiguous'),
}
const formWords = read<string[]>('form_words')

const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()

function checkText(where: string, text: Localized | undefined) {
  if (!text?.en?.trim() || !text.hi?.trim()) errors.push(`${where}: en and hi are both required`)
  else if (!/\p{Script=Devanagari}/u.test(text.hi)) errors.push(`${where}: hi has no Devanagari (${text.hi})`)
}

const urls = new Set<string>()
function checkUrl(where: string, url: string) {
  if (!url?.startsWith('https://')) errors.push(`${where}: source is not https (${url})`)
  else urls.add(url)
}

const owners = new Map<string, Set<string>>()
const ids = new Map<string, string>()

for (const [table, entries] of Object.entries(tables)) {
  for (const [id, e] of Object.entries(entries)) {
    const where = `${table}.${id}`
    // An ambiguous name may share its id with the herb it can refer to.
    if (table !== 'ambiguous') {
      const other = ids.get(id)
      if (other) errors.push(`${where}: id already used in ${other}`)
      ids.set(id, table)
    }
    if (table === 'products') {
      if (typeof e.name !== 'string' || /\p{Script=Devanagari}/u.test(e.name)) errors.push(`${where}: product name must be a Latin-script string`)
    } else checkText(`${where}.name`, e.name)
    if (e.note) checkText(`${where}.note`, e.note)
    if (e.part_used) checkText(`${where}.part_used`, e.part_used)
    if (!e.sources?.length) errors.push(`${where}: no source`)
    for (const s of e.sources ?? []) checkUrl(where, s.url)
    for (const c of e.compounds ?? []) {
      checkUrl(`${where}.${c.name}`, c.source_url)
      if ((c.formula === null) !== (c.cid === null)) errors.push(`${where}.${c.name}: formula and cid must go together`)
    }
    if (table === 'herbs' && !e.compounds?.length) errors.push(`${where}: no compounds`)
    for (const i of e.ingredients ?? []) {
      checkText(`${where}.${i.name.en}`, i.name)
      if (i.herb !== null && !(i.herb in herbs)) errors.push(`${where}: unknown herb "${i.herb}"`)
    }
    for (const m of e.minerals ?? []) {
      checkText(`${where}.${m.name.en}`, m.name)
      if (!m.element) errors.push(`${where}: mineral without element`)
    }
    const listed: Amounted[] = [...(e.ingredients ?? []), ...(e.minerals ?? [])]
    if (table === 'products') {
      if (e.amount_basis === undefined) errors.push(`${where}: amount_basis is required (null when the label does not state it)`)
      else if (e.amount_basis) checkText(`${where}.amount_basis`, e.amount_basis)
    }
    if (table === 'formulations') {
      for (const i of listed) {
        if (i.amount !== undefined) errors.push(`${where}.${i.name.en}: use recipe_amount, not amount`)
        if (i.recipe_amount) checkText(`${where}.${i.name.en}.recipe_amount`, i.recipe_amount)
      }
      const shares = listed.flatMap((i) => (i.share === undefined ? [] : [i.share]))
      if (shares.length) {
        const total = shares.reduce((a, b) => a + b, 0)
        if (!e.complete || e.contains_alcohol) errors.push(`${where}: share is not allowed on a partial or fermented recipe`)
        if (Math.abs(total - 100) > 3) errors.push(`${where}: shares add up to ${total}`)
      }
      if (/(arishta|asava)$/.test(id) && e.contains_alcohol !== true) errors.push(`${where}: fermented liquid without contains_alcohol`)
    }
    for (const alias of e.aliases ?? []) {
      const key = norm(alias)
      const set = owners.get(key) ?? new Set()
      set.add(table === 'ambiguous' ? 'ambiguous' : where)
      owners.set(key, set)
    }
  }
}

// Two forms of one product may share a name: the app then asks which is meant.
const sameProduct = (set: Set<string>) =>
  [...set].every((w) => w.startsWith('products.dabur_pudin_hara_'))

for (const [alias, set] of owners) {
  if (set.size > 1 && !set.has('ambiguous') && !sameProduct(set)) errors.push(`alias "${alias}" points at ${[...set].join(', ')}`)
}
for (const [word, spellings] of Object.entries(formWords)) {
  if (!spellings.some((s) => /\p{Script=Devanagari}/u.test(s))) errors.push(`form_words.${word}: no Devanagari spelling`)
  if (!spellings.some((s) => /[a-z]/i.test(s))) errors.push(`form_words.${word}: no Latin spelling`)
}

if (process.argv.includes('--urls')) {
  const agent = 'Mozilla/5.0 (compatible; parchi-link-check)'
  const byHost = Map.groupBy(urls, (u: string) => new URL(u).host)
  const blocked: string[] = []
  await Promise.all(
    [...byHost.values()].map(async (queue) => {
      // At most two requests at a time per site.
      const worker = async () => {
        for (let url = queue.pop(); url; url = queue.pop()) {
          try {
            const res = await fetch(url, { headers: { 'user-agent': agent }, signal: AbortSignal.timeout(30000) })
            await res.body?.cancel()
            if ([401, 403, 429].includes(res.status)) blocked.push(`${res.status} ${url}`)
            else if (!res.ok) errors.push(`URL ${res.status} ${url}`)
          } catch (error) {
            errors.push(`URL failed ${url} (${String(error)})`)
          }
          await new Promise((done) => setTimeout(done, 400))
        }
      }
      await Promise.all([worker(), worker()])
    }),
  )
  console.log(`checked ${urls.size} source URLs; ${blocked.length} block scripts`)
  for (const line of blocked) console.log(`  blocked: ${line}`)
}

if (errors.length) {
  console.error(`${errors.length} problem(s):`)
  for (const e of errors) console.error(`  ${e}`)
  process.exit(1)
}
console.log(`ayurveda data OK (${ids.size} entries, ${urls.size} source URLs)`)
