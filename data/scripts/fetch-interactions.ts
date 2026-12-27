/**
 * Caches the text of every label cited by the interaction rules, so their quotes can be checked word for word.
 * Sources are listed in data/curated/interactions/labels.json. Resumable: cached files are not fetched again.
 * Run: node --experimental-strip-types data/scripts/fetch-interactions.ts
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { cacheDir, cachePath, htmlToText, readLabels } from './lib-interactions.ts'

mkdirSync(cacheDir, { recursive: true })
let failed = 0
for (const [key, { url }] of Object.entries(readLabels())) {
  const file = cachePath(key)
  if (existsSync(file)) continue
  const setid = /setid=([0-9a-f-]+)/.exec(url)?.[1]
  const from = setid ? `https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/${setid}.xml` : url
  await new Promise((r) => setTimeout(r, 500))
  try {
    // eMC sets a cookie and redirects, so follow by hand and keep cookies.
    let target = from
    let cookie = ''
    let res: Response | undefined
    for (let hop = 0; hop < 6; hop++) {
      res = await fetch(target, { headers: { 'User-Agent': 'label-data-fetcher/1.0', cookie }, redirect: 'manual', signal: AbortSignal.timeout(60000) })
      cookie = [cookie, ...res.headers.getSetCookie().map((c) => c.split(';')[0])].filter(Boolean).join('; ')
      const next = res.headers.get('location')
      if (res.status < 300 || res.status >= 400 || !next) break
      target = new URL(next, target).href
    }
    if (!res?.ok) throw new Error(`HTTP ${res?.status}`)
    writeFileSync(file, htmlToText(await res.text()) + '\n')
    console.log('cached', key)
  } catch (e) {
    failed++
    console.log('FAILED', key, (e as Error).message)
  }
}
console.log(failed ? `${failed} failed` : 'all labels cached')
