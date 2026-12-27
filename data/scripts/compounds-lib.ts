import { existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const CACHE = join(ROOT, 'data', 'cache', 'pubchem')
export const OUTPUT = join(ROOT, 'public', 'data', 'compounds.json')
const DATA = process.env.PARCHI_DATA_DIR ?? join(ROOT, 'public', 'data')

export function readJson(path: string): any {
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function readCsv(path: string): Record<string, string>[] {
  if (!existsSync(path)) return []
  const rows: string[][] = []
  let row: string[] = [], field = '', quoted = false
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '').replace(/\r/g, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') field += c
      else if (text[i + 1] === '"') { field += '"'; i++ }
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  const [head, ...body] = rows
  return body.filter(r => r.some(Boolean)).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))
}

export const curatedCsv = (name: string) => readCsv(join(ROOT, 'data', 'curated', name))

/** Salt, ester and hydrate words. An alias carrying one the id lacks is not the ingredient as named. */
const SALT = /\b(acetate|hydrochloride|hcl|sodium|potassium|calcium|magnesium|sulfate|sulphate|maleate|mesylate|besylate|besilate|tartrate|citrate|fumarate|succinate|phosphate|nitrate|mononitrate|dipropionate|propionate|valerate|furoate|bromide|chloride|trihydrate|monohydrate|dihydrate|anhydrous|hydrobromide|erbumine|diethylamine|medoxomil|axetil|proxetil|marboxil|pivoxil|disoproxil|etexilate|mofetil|oxalate|gluconate|carbonate|ip|bp|usp)\b/i

export const norm = (s: string) => s.toLowerCase().replace(/sulph/g, 'sulf').replace(/[^a-z0-9]+/g, '')

export interface Target {
  id: string
  curated: boolean
  /** Name searched first, then fallbacks. */
  queries: string[]
  /** Normalised names a PubChem title may equal. */
  accept: Set<string>
}

export function loadTargets(): Target[] {
  const ids: string[] = readJson(join(DATA, 'brands.json')).ingredients
  const data = readJson(join(DATA, 'ingredients.json'))
  const aliases = new Map<string, string[]>()
  for (const [alias, id] of Object.entries(data.aliases as Record<string, string>)) {
    aliases.set(id, [...(aliases.get(id) ?? []), alias])
  }
  const queries = new Map(curatedCsv('compound_queries.csv').map(r => [r.id, r.query]))
  return ids.map(id => {
    const info = data.ingredients[id]
    const own = [info.name as string, id.replace(/_/g, ' ')]
    const named = own.join(' ')
    const plain = (aliases.get(id) ?? []).filter(a => {
      const salt = a.match(SALT)
      return !salt || named.toLowerCase().includes(salt[0].toLowerCase())
    })
    const q = queries.get(id)
    const all = q ? [q] : [...own, ...plain]
    const unique = [...new Map(all.map(n => [norm(n), n])).values()]
    return { id, curated: !!info.curated, queries: unique.slice(0, 6), accept: new Set([...unique, ...own, ...plain].map(norm)) }
  })
}

export const cacheName = (query: string) =>
  join(CACHE, 'name', `${query.toLowerCase().replace(/[^a-z0-9]+/g, '-')}_${Buffer.from(query.toLowerCase()).toString('base64url').slice(-10)}.json`)
export const cacheSynonyms = (cid: number) => join(CACHE, 'synonyms', `${cid}.json`)
export const cacheCid = (cid: number) => join(CACHE, 'cid', `${cid}.json`)

export interface Props { CID: number; Title?: string; MolecularFormula: string; MolecularWeight: string }

export interface Match {
  query: string
  props: Props
  /** How the record was tied to our name. */
  via: 'title' | 'synonym' | 'none'
  candidates: Props[]
}

/** Picks the record for a target from cached responses. Null when no query returned anything. */
export function findMatch(t: Target): Match | null {
  for (const query of t.queries) {
    const path = cacheName(query)
    if (!existsSync(path)) continue
    const found: Props[] = readJson(path).body?.PropertyTable?.Properties ?? []
    const candidates = found.filter(p => p.MolecularFormula)
    if (!candidates.length) continue
    const byTitle = candidates.find(p => p.Title && t.accept.has(norm(p.Title)))
    if (byTitle) return { query, props: byTitle, via: 'title', candidates }
    for (const props of candidates) {
      const file = cacheSynonyms(props.CID)
      if (!existsSync(file)) continue
      const names: string[] = readJson(file).body?.InformationList?.Information?.[0]?.Synonym ?? []
      if (names.some(n => t.accept.has(norm(n)))) return { query, props, via: 'synonym', candidates }
    }
    return { query, props: candidates[0], via: 'none', candidates }
  }
  return null
}
