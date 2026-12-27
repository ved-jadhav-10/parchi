/**
 * Writes src/features/sources/facts.json, so the Sources page does not load the data files just to count them.
 * Run after any data change: node --experimental-strip-types data/scripts/build-source-facts.ts
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { sourceFacts } from './source-facts-lib.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
writeFileSync(new URL('src/features/sources/facts.json', new URL('../../', import.meta.url)), JSON.stringify(sourceFacts(root), null, 2) + '\n')
console.log('wrote src/features/sources/facts.json')
