/**
 * Builds public/data/interaction_rules.json from data/curated/interactions/rules.json.
 * Pass the path of a DDInter ddi.json (from parchi-test) to also copy it, licence fields included.
 * Run: node --experimental-strip-types data/scripts/build-interactions.ts [path/to/ddi.json]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { builtRules, path, readClasses, readRules } from './lib-interactions.ts'

const rules = readRules()
writeFileSync(path('public/data/interaction_rules.json'), builtRules(rules, readClasses()))

const source = process.argv[2]
const target = path('public/data/ddi.json')
if (source) writeFileSync(target, readFileSync(source))
if (!existsSync(target)) throw new Error('public/data/ddi.json is missing: pass the path of the source file')
const ddi = JSON.parse(readFileSync(target, 'utf8'))
if (ddi.schema !== 1 || !ddi.source?.name || !ddi.source?.url || !ddi.source?.licence) {
  throw new Error('ddi.json has lost its schema or its DDInter credit and licence fields')
}

console.log(`interaction_rules.json: ${rules.length} rules; ddi.json: ${ddi.pairs.length} pairs, ${ddi.source.licence}`)
