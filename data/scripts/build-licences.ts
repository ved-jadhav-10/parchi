/**
 * Writes public/third-party-licences.txt. Run after changing a dependency:
 * node --experimental-strip-types data/scripts/build-licences.ts
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { licencesText } from './licences-lib.ts'

const root = new URL('../../', import.meta.url)
writeFileSync(new URL('public/third-party-licences.txt', root), licencesText(fileURLToPath(root)))
console.log('wrote public/third-party-licences.txt')
