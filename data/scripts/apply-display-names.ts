/**
 * Sets display names in public/data/ingredients.json from data/curated/display_names.csv so that a
 * name agrees with its formula. Ids and aliases never change. Repeatable.
 * Run: node --experimental-strip-types data/scripts/apply-display-names.ts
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
const next = JSON.stringify(data) + (text.endsWith('\n') ? '\n' : '')
if (next !== text) writeFileSync(path, next)
