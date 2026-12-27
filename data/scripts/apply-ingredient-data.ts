/**
 * Applies curated changes to public/data/ingredients.json: display names (display_names.csv) and
 * drug classes and ATC codes (ingredient_classes.csv). Classes are added, never removed. Ids and
 * aliases never change. Repeatable.
 * Run: node --experimental-strip-types data/scripts/apply-ingredient-data.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, curatedCsv } from './compounds-lib.ts'

const path = join(ROOT, 'public', 'data', 'ingredients.json')
const text = readFileSync(path, 'utf8')
const data = JSON.parse(text)
for (const r of curatedCsv('display_names.csv')) {
  if (!data.ingredients[r.id]) throw new Error(`unknown ingredient ${r.id}`)
  data.ingredients[r.id].name = r.name
}
for (const r of curatedCsv('ingredient_classes.csv')) {
  const info = data.ingredients[r.id]
  if (!info) throw new Error(`unknown ingredient ${r.id}`)
  info.classes = [...new Set([...(info.classes ?? []), ...r.classes.split('|')])]
  const atc = [...new Set([...(info.atc ?? []), ...r.atc.split('|').filter(Boolean)])]
  if (atc.length) info.atc = atc
}
const next = JSON.stringify(data) + (text.endsWith('\n') ? '\n' : '')
if (next !== text) writeFileSync(path, next)
