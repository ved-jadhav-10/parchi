/**
 * Writes public/data/side_effects.json from data/curated/side-effects/. No network, no cache.
 * Run: node --experimental-strip-types data/scripts/build-side-effects.ts
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, readJson } from './compounds-lib.ts'
import { SIDE_DIR } from './side-effects-lib.ts'

const terms = readJson(join(SIDE_DIR, 'terms.json'))
const items = readJson(join(SIDE_DIR, 'items.json'))
/*
 * Parchi shortens and translates what it read, and the NHS terms (clause 3.6(b)) say adapted content must not be
 * attributed to the NHS. So those links are offered as further reading, by address, not as where our words come from.
 */
for (const item of Object.values(items) as { sources: { label: string }[] }[]) {
  for (const s of item.sources) s.label = s.label.replace(/^NHS: (.*)$/, 'Further reading: $1 (nhs.uk)')
}
writeFileSync(join(ROOT, 'public', 'data', 'side_effects.json'), JSON.stringify({ schema: 1, terms, items }) + '\n')
console.log(`wrote ${Object.keys(items).length} items, ${Object.keys(terms).length} terms`)
