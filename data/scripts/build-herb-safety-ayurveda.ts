// Builds public/data/herb_safety.json from data/curated/ayurveda/safety.json.
// Run: node --experimental-strip-types data/scripts/build-herb-safety-ayurveda.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../../', import.meta.url)
const safety = JSON.parse(readFileSync(new URL('data/curated/ayurveda/safety.json', root), 'utf8'))

// Sources mostly say "may cause", not how often, so the app must not call `common` "common".
const out = { schema: 1, frequency_known: false, terms: safety.terms, herbs: safety.herbs, rules: safety.rules, hazards: safety.hazards }

mkdirSync(fileURLToPath(new URL('public/data/', root)), { recursive: true })
writeFileSync(new URL('public/data/herb_safety.json', root), JSON.stringify(out) + '\n')

console.log(
  `herb_safety.json: ${Object.keys(out.terms).length} terms, ${Object.keys(out.herbs).length} herbs, ` +
    `${out.rules.length} rules, ${out.hazards.length} hazards`,
)
