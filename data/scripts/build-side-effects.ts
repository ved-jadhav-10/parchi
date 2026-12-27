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
writeFileSync(join(ROOT, 'public', 'data', 'side_effects.json'), JSON.stringify({ schema: 1, terms, items }) + '\n')
console.log(`wrote ${Object.keys(items).length} items, ${Object.keys(terms).length} terms`)
