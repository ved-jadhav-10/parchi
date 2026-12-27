/**
 * Downloads PubChem records into data/cache/pubchem. Resumable: cached requests are skipped.
 * PubChem allows 5 requests per second; this stays near 3. Never run two at once.
 * Run: node --experimental-strip-types data/scripts/fetch-compounds.ts
 */
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { CACHE, cacheCid, cacheName, cacheSynonyms, curatedCsv, findMatch, loadTargets, readJson } from './compounds-lib.ts'

const BASE = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound'
const PROPS = 'property/Title,MolecularFormula,MolecularWeight/JSON'
const GAP_MS = 320
let last = 0
const failed: string[] = []
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Caches successes and "no such record". Server errors are retried and never cached. */
async function get(file: string, url: string, form?: Record<string, string>): Promise<void> {
  if (existsSync(file)) return
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(Math.max(0, last + GAP_MS - Date.now()))
    last = Date.now()
    try {
      const res = await fetch(url, {
        method: form ? 'POST' : 'GET',
        body: form ? new URLSearchParams(form) : undefined,
        headers: { 'User-Agent': 'compound-data-fetcher/1.0' },
        signal: AbortSignal.timeout(30000),
      })
      const text = await res.text()
      if (res.ok || res.status === 404) {
        const body = JSON.parse(text)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, JSON.stringify({ url, form, status: res.status, fetched_on: new Date().toISOString().slice(0, 10), body }))
        return
      }
      console.warn(`${res.status} ${url} ${form?.name ?? ''}`)
      if (res.status < 500 && res.status !== 429) break
    } catch (e) {
      console.warn(`${(e as Error).message} ${url}`)
    }
    await sleep(2000 * 2 ** attempt)
  }
  failed.push(`${url} ${form?.name ?? ''}`)
}

mkdirSync(CACHE, { recursive: true })
const lock = join(CACHE, 'fetch.lock')
writeFileSync(lock, String(process.pid), { flag: 'wx' }) // fails if another fetcher holds it
try {
  const skip = new Set(curatedCsv('compound_kinds.csv').map(r => r.id))
  const overrides = curatedCsv('compound_overrides.csv')
  for (const r of overrides) {
    skip.add(r.id)
    if (r.cid) await get(cacheCid(Number(r.cid)), `${BASE}/cid/${Number(r.cid)}/${PROPS}`)
  }
  const targets = loadTargets().filter(t => !skip.has(t.id))
  let n = 0
  for (const t of targets) {
    for (const query of t.queries) {
      await get(cacheName(query), `${BASE}/name/${PROPS}`, { name: query })
      const path = cacheName(query)
      if (existsSync(path) && readJson(path).status === 200) break
    }
    const m = findMatch(t)
    if (m && m.via !== 'title') {
      for (const c of m.candidates.slice(0, 3)) {
        await get(cacheSynonyms(c.CID), `${BASE}/cid/${c.CID}/synonyms/JSON`)
        if (findMatch(t)?.via === 'synonym') break
      }
    }
    if (++n % 100 === 0) console.log(`${n}/${targets.length}`)
  }
} finally {
  rmSync(lock)
}
console.log(`done, ${failed.length} failed`)
for (const f of failed) console.log('FAILED', f)
if (failed.length) process.exitCode = 1
