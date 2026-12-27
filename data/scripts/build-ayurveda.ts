// Builds public/data/ayurveda.json from data/curated/ayurveda/.
// Run: node --experimental-strip-types data/scripts/build-ayurveda.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../../', import.meta.url)
const read = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`data/curated/ayurveda/${name}.json`, root), 'utf8'))

/** Entries in key order; field order inside an entry is kept as curated. */
const sorted = (table: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.keys(table).sort().map((key) => [key, table[key]]))

const out = {
  schema: 1,
  herbs: sorted(read('herbs')),
  formulations: sorted(read('formulations')),
  products: sorted(read('products')),
  ambiguous: sorted(read('ambiguous')),
  form_words: sorted(read('form_words')),
}

mkdirSync(fileURLToPath(new URL('public/data/', root)), { recursive: true })
writeFileSync(new URL('public/data/ayurveda.json', root), JSON.stringify(out) + '\n')

console.log(
  `ayurveda.json: ${Object.keys(out.herbs).length} herbs, ${Object.keys(out.formulations).length} formulations, ` +
    `${Object.keys(out.products).length} products, ${Object.keys(out.ambiguous).length} ambiguous names`,
)
