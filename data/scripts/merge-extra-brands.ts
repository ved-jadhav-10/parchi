/**
 * Appends data/curated/extra_brands.csv to public/data/brands.json, adding any new ingredients from
 * extra_ingredients.csv to brands.json and ingredients.json, after taking out the rows named in
 * excluded_brands.csv (wrong in the source data, each with its reason) and correcting the form of the
 * rows named in form_fixed_brands.csv. Other entries never change, and ingredient and composition
 * indexes stay put; a second run changes nothing.
 * Composition: "id=mg" | "id=mg/Nml" | "id=N%ww" | "id=Niu" | "id=?", joined by ";".
 * Run: node --experimental-strip-types data/scripts/merge-extra-brands.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, curatedCsv } from './compounds-lib.ts'

const load = (name: string) => {
  const path = join(ROOT, 'public', 'data', name)
  const text = readFileSync(path, 'utf8')
  return { path, text, json: JSON.parse(text) }
}
const save = (f: ReturnType<typeof load>) => {
  const next = JSON.stringify(f.json) + (f.text.endsWith('\n') ? '\n' : '')
  if (next !== f.text) writeFileSync(f.path, next)
}
const brands = load('brands.json'), ingredients = load('ingredients.json')
const b = brands.json, ing = ingredients.json

for (const r of curatedCsv('extra_ingredients.csv')) {
  if (!b.ingredients.includes(r.id)) b.ingredients.push(r.id) // appended: indexes stay put
  ing.ingredients[r.id] ??= { name: r.name, curated: false }
  for (const alias of [r.name, ...r.aliases.split('|')]) if (alias) ing.aliases[alias.toLowerCase()] ??= r.id
}

function entry(part: string, brand: string): unknown[] {
  const [id, value] = part.split('=')
  const i = b.ingredients.indexOf(id)
  if (i < 0 || value === undefined) throw new Error(`${brand}: bad ingredient "${part}"`)
  if (value === '?') return [i, 0, null, '?']
  let m = value.match(/^([\d.]+)%(ww)$/)
  if (m) return [i, 0, null, `percent_${m[2]}`, Number(m[1])]
  m = value.match(/^([\d.]+)iu$/)
  if (m) return [i, 0, null, 'iu', Number(m[1])]
  m = value.match(/^([\d.]+)(?:\/([\d.]+)ml)?$/)
  if (!m) throw new Error(`${brand}: bad strength "${part}"`)
  return m[2] ? [i, Number(m[1]), Number(m[2])] : [i, Number(m[1])]
}

// Rows are taken out by name and form. Hand-curated notes are keyed by row position, so they move along.
const excluded = new Set(curatedCsv('excluded_brands.csv').map(r => `${r.brand}|${r.form}`))
const kept: any[] = [], curated: Record<string, unknown> = {}
b.brands.forEach((row: any[], i: number) => {
  // a hand-added row may carry the name of the wrong one it replaces
  if (!b.curated[i] && excluded.has(`${row[0]}|${b.forms[row[2]]}`)) return
  if (b.curated[i]) curated[kept.length] = b.curated[i]
  kept.push(row)
})
const removed = b.brands.length - kept.length
b.brands = kept
b.curated = curated

// Forms the source data does not have are appended, so that form indexes stay put.
for (const [form, route] of [['oral_gel', 'oral'], ['inhalation_capsule', 'inhaled']]) {
  if (!b.forms.includes(form)) b.forms.push(form)
  b.form_route[form] = route
}
const formFixes = new Map(curatedCsv('form_fixed_brands.csv').map(r => [`${r.brand}|${r.old_form}`, r.new_form]))
let refiled = 0
for (const row of b.brands as any[][]) {
  const next = formFixes.get(`${row[0]}|${b.forms[row[2]]}`)
  if (!next) continue
  if (!b.forms.includes(next)) throw new Error(`${row[0]}: unknown form "${next}"`)
  row[2] = b.forms.indexOf(next)
  refiled++
}

const compositions = new Map<string, number>(b.compositions.map((c: unknown, i: number) => [JSON.stringify(c), i]))
let added = 0
for (const r of curatedCsv('extra_brands.csv')) {
  const form = b.forms.indexOf(r.form)
  if (form < 0) throw new Error(`${r.brand}: unknown form "${r.form}"`)
  if (b.brands.some((x: any[]) => x[0].toLowerCase() === r.brand.toLowerCase() && x[2] === form)) continue
  const composition = r.composition.split(';').map(p => entry(p, r.brand))
  const key = JSON.stringify(composition)
  if (!compositions.has(key)) compositions.set(key, b.compositions.push(composition) - 1)
  b.curated[String(b.brands.length)] = {
    source: r.source_url, checked_on: r.checked_on, pharmacist_approved: false,
    aliases: r.aliases ? r.aliases.split('|') : [], notes: r.notes, replaces: [],
  }
  b.brands.push([r.brand, compositions.get(key), form, b.flag_bits.curated, 0])
  added++
}
save(brands)
save(ingredients)
console.log(`removed ${removed} brands, added ${added}, refiled ${refiled}`)
