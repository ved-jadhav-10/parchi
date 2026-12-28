/**
 * Caches openFDA drug labels, NHS medicine pages and the pages listed in side-effects/pages.csv, for side-effect curation. Resumable.
 * openFDA without a key: 240 requests a minute, 1,000 a day. This sends about 2 a second.
 * Fetches the [count] most used ingredients and every curated one.
 * Run: node --experimental-strip-types data/scripts/fetch-labels.ts [count]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, readCsv, readJson } from './compounds-lib.ts'
import { SIDE_DIR, rankIngredients, splitKey, usName, nhsSlug } from './side-effects-lib.ts'

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const UA = { 'User-Agent': 'label-data-fetcher/1.0' }

async function get(url: string, file: string) {
  // a page that was not found is tried again when its address has since been corrected
  if (existsSync(file)) {
    const old = JSON.parse(readFileSync(file, 'utf8'))
    if (old.status !== 404 || old.url === url) return
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    await sleep(500)
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(40000) })
      if (res.ok || res.status === 404) {
        writeFileSync(file, JSON.stringify({ url, status: res.status, fetched_on: new Date().toISOString().slice(0, 10), body: await res.text() }))
        return
      }
      console.warn(res.status, url)
      if (res.status === 429 && url.includes('api.fda.gov')) await sleep(30000)
    } catch (e) {
      console.warn((e as Error).message, url)
    }
    await sleep(3000 * 2 ** attempt)
  }
  console.log('FAILED', url)
}

/** NHS medicines without a separate side-effects page: the main page is read instead. */
const NHS_MAIN: Record<string, string> = {
  amitriptyline: "amitriptyline-for-depression", fluoxetine: "fluoxetine-prozac", sildenafil: "sildenafil-viagra",
  dexamethasone: "dexamethasone-tablets-and-liquid", budesonide: "budesonide-inhalers", mometasone: "mometasone-skin-creams",
  betamethasone: "betamethasone-skin", progesterone: "utrogestan-micronised-progesterone", isotretinoin: "isotretinoin-capsules",
  colecalciferol: "vitamin-d", beclometasone: "beclometasone-inhalers", levosalbutamol: "salbutamol-inhaler",
}

/** A record whose page was not found is replaced by the medicine's main page, when that exists. */
async function mainPage(slug: string, file: string) {
  if (!existsSync(file) || JSON.parse(readFileSync(file, "utf8")).status === 200) return
  await sleep(500)
  const res = await fetch(`https://www.nhs.uk/medicines/${slug}/`, { headers: UA, signal: AbortSignal.timeout(40000) })
  if (res.ok) writeFileSync(file, JSON.stringify({ url: res.url, status: 200, fetched_on: new Date().toISOString().slice(0, 10), body: await res.text() }))
}

for (const dir of ['openfda', 'web']) mkdirSync(join(ROOT, 'data', 'cache', dir), { recursive: true })
const info = readJson(join(ROOT, 'public', 'data', 'ingredients.json')).ingredients
let n = 0
const curatedIds = Object.keys(info).filter(k => info[k].curated)
// not curated or widely branded, but with dangers that must be shown
const EXTRA = ['amiodarone', 'digoxin', 'apixaban', 'dabigatran_etexilate', 'clozapine', 'lisinopril',
  ...Object.keys(info).filter(k => /insulin|human_premix|repaglinide/.test(k))]

for (const id of new Set([...EXTRA, ...rankIngredients().slice(0, Number(process.argv[2] ?? 160)), ...curatedIds])) {
  const name = usName(id, info[id].name)
  const search = encodeURIComponent(`openfda.generic_name:"${name}"`)
  const file = join(ROOT, 'data', 'cache', 'openfda', `${id}.json`)
  await get(`https://api.fda.gov/drug/label.json?search=${search}+AND+_exists_:adverse_reactions&limit=15`, file)
  if (existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).status === 404) {
    await get(`https://api.fda.gov/drug/label.json?search=${search}&limit=15`, join(ROOT, 'data', 'cache', 'openfda', `${id}.otc.json`))
  }
  const slug = nhsSlug(id, info[id].name)!
  // inhaler pages use the plural in their addresses
  const [side, who] = id === 'salbutamol' ? [`side-effects-of-${slug}s`, `who-can-and-cannot-use-${slug}s`] : [`side-effects-of-${slug}`, `who-can-and-cannot-take-${slug}`]
  await get(`https://www.nhs.uk/medicines/${slug}/${side}/`, join(ROOT, 'data', 'cache', 'web', `${id}.nhs-side.json`))
  await get(`https://www.nhs.uk/medicines/${slug}/${who}/`, join(ROOT, 'data', 'cache', 'web', `${id}.nhs-who.json`))
  await mainPage(NHS_MAIN[id] ?? slug, join(ROOT, 'data', 'cache', 'web', `${id}.nhs-side.json`))
  if (++n % 20 === 0) console.log(n)
}
// entries for one route: labels for that route alone, and an NHS page only where one is named for it
for (const line of readFileSync(join(SIDE_DIR, 'picks.txt'), 'utf8').split(/\r?\n/)) {
  const [key, source] = line.split('|')
  if (line.startsWith('#') || !key.includes('@')) continue
  const { id } = splitKey(key)
  const [kind, route = 'oral'] = source.split(':')
  if (kind === 'f') {
    const search = `openfda.generic_name:"${usName(id, info[id].name)}"+AND+openfda.route:"${route.toUpperCase()}"`.replace(/ /g, '%20')
    const file = join(ROOT, 'data', 'cache', 'openfda', `${id}.${route.toLowerCase()}.json`)
    await get(`https://api.fda.gov/drug/label.json?search=${search}+AND+_exists_:adverse_reactions&limit=15`, file)
    // over the counter labels have no section of adverse reactions
    if (existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).status === 404) await get(`https://api.fda.gov/drug/label.json?search=${search}&limit=15`, file)
  }
  const slug = nhsSlug(key, info[id].name)
  if (slug) {
    await get(`https://www.nhs.uk/medicines/${slug}/side-effects-of-${slug}/`, join(ROOT, 'data', 'cache', 'web', `${key}.nhs-side.json`))
    await get(`https://www.nhs.uk/medicines/${slug}/who-can-and-cannot-take-${slug}/`, join(ROOT, 'data', 'cache', 'web', `${key}.nhs-who.json`))
    await mainPage(slug, join(ROOT, 'data', 'cache', 'web', `${key}.nhs-side.json`))
  }
}
// UK and EU regulator pages for ingredients that have no US label
for (const { id, url } of readCsv(join(ROOT, 'data', 'curated', 'side-effects', 'pages.csv'))) {
  await get(url, join(ROOT, 'data', 'cache', 'web', `${id}.other.json`))
}
// dependence, driving and similar are often only on the common-questions page
for (const id of ['diazepam', 'clonazepam', 'lorazepam', 'zolpidem', 'tramadol', 'codeine', 'pregabalin', 'gabapentin']) {
  const slug = nhsSlug(id, info[id].name)!
  await get(`https://www.nhs.uk/medicines/${slug}/common-questions-about-${slug}/`, join(ROOT, 'data', 'cache', 'web', `${id}.nhs-faq.json`))
  await get(`https://www.nhs.uk/medicines/${slug}/about-${slug}/`, join(ROOT, 'data', 'cache', 'web', `${id}.nhs-about.json`))
}
console.log('done')
