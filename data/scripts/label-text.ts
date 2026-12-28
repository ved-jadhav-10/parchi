/** Turns cached openFDA labels and NHS pages into plain-text sections. No network. */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, readJson } from './compounds-lib.ts'
import { usName, type Doc } from './side-effects-lib.ts'

export const htmlText = (html: string) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<h([1-4])[^>]*>/g, (_, level) => `\n${'#'.repeat(Number(level))} `)
    .replace(/<li[^>]*>/g, '\n- ')
    .replace(/<\/(p|h[1-4]|ul|ol|div)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x27|#39|rsquo|lsquo|apos|#8217);|\u2019/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&[a-z#0-9]+;/g, ' ')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')

const cache = (dir: string, file: string) => join(ROOT, 'data', 'cache', dir, file)

export function nhsDoc(id: string): Doc | null {
  const blocks: { head: string; text: string }[] = []
  let url = ''
  for (const page of ['nhs-side', 'nhs-who']) {
    const path = cache('web', `${id}.${page}.json`)
    if (!existsSync(path)) continue
    const record = readJson(path)
    if (record.status !== 200) continue
    url ||= record.url
    const main = record.body.match(/<main[\s\S]*<\/main>/)?.[0] ?? record.body
    // the whole "who can" page is about who should be careful
    if (page === 'nhs-who') blocks.push({ head: 'who can take it', text: htmlText(main) })
    else {
      // a section owns the deeper headings that follow it
      let owner = { head: '', level: 9 }
      for (const line of htmlText(main).split('\n')) {
        const m = line.match(/^(#+) (.*)$/)
        if (m && (m[1].length <= owner.level || /side effects|^who |^pregnancy|breastfeeding|alcohol|driving|non-urgent|more about/i.test(m[2]))) {
          owner = { head: m[2].trim().toLowerCase(), level: m[1].length }
          blocks.push({ head: owner.head, text: '' })
        } else if (blocks.length) blocks.at(-1)!.text += `${m ? m[2] : line}\n`
      }
    }
  }
  const pick = (re: RegExp) => blocks.filter(b => re.test(b.head)).map(b => b.text).join('\n')
  const sections: Record<string, string> = {
    common: pick(/^(very )?common side effects/),
    serious: pick(/^(serious side effects|serious allergic|immediate action)/),
    careful: pick(/^who (can|may|should)|^check if|^pregnancy|breastfeeding|alcohol|driving/),
  }
  // pages without those headings still say "Common side effects of X include:" above the list
  const all = blocks.filter(b => /side effects/.test(b.head)).map(b => b.text).join('\n')
  if (!sections.common) {
    const at = all.search(/(these )?common side effects[^\n]*(include|happen)/i)
    if (at >= 0) sections.common = all.slice(at).split(/\n(?=[^\n]*(?:Non-urgent|Serious side effects|Uncommon))/)[0]
  }
  // a few pages say only "Side effects of X include:" above their list
  if (!sections.common) {
    const at = all.search(/^side effects of [^\n]* include:/im)
    if (at >= 0) sections.common = all.slice(at).split(/\n(?=[^\n]*(?:You can try|Non-urgent|Serious side effects))/)[0]
  }
  if (!sections.serious) {
    const at = all.search(/serious bleeding can include/i)
    if (at >= 0) sections.serious = all.slice(at)
  }
  if (!sections.common && !sections.serious) return null
  return { type: 'nhs', url, label: `NHS: ${url.split('/').filter(Boolean).at(-1)!.replace(/-/g, ' ')}`, sections }
}

export function pvpiDoc(id: string, name: string): Doc | null {
  const path = cache('web', `${id}.pvpi.json`)
  if (!existsSync(path)) return null
  const record = readJson(path)
  const text = record.body.replace(/\s+/g, ' ')
  return { type: 'other', url: record.url, label: `India PvPI drug safety alert: ${name.toLowerCase()}`, sections: { warnings: text } }
}

/** The NHS common-questions and about pages, where dependence and driving are often explained. */
export function nhsPage(id: string, kind: 'faq' | 'about'): Doc | null {
  const path = cache('web', `${id}.nhs-${kind}.json`)
  if (!existsSync(path)) return null
  const record = readJson(path)
  if (record.status !== 200) return null
  const text = htmlText(record.body.match(/<main[\s\S]*<\/main>/)?.[0] ?? record.body).replace(/(?<=[.?!]) /g, '\n')
  return {
    type: 'nhs', url: record.url, label: `NHS: ${record.url.split('/').filter(Boolean).at(-1)!.replace(/-/g, ' ')}`,
    sections: { serious: text, careful: text },
  }
}

const flat = (v: unknown) => (Array.isArray(v) ? v.join(' ') : '').replace(/\s+/g, ' ')

/** `routed` adds the labels fetched for one route alone, which only a key for that route reads. */
export function fdaDoc(id: string, name: string, route?: string, setId?: string, routed = false): Doc | null {
  const results: any[] = []
  const files = [`${id}.json`, `${id}.otc.json`]
  if (routed) files.push(`${id}.${(route ?? 'oral').toLowerCase()}.json`)
  for (const file of files) {
    const path = cache('openfda', file)
    if (!existsSync(path)) continue
    const record = readJson(path)
    if (record.status === 200) results.push(...(JSON.parse(record.body).results ?? []))
  }
  const word = usName(id, name).split(/[ -]/)[0].toLowerCase()
  const single = !usName(id, name).includes(' and ')
  const want = (route ?? 'oral').toUpperCase()
  const score = (r: any) => {
    const subs: string[] = r.openfda?.substance_name ?? []
    const routes: string[] = r.openfda?.route ?? []
    if (!`${subs.join(' ')} ${flat(r.openfda?.generic_name)}`.toLowerCase().includes(word)) return -1
    // a label for a combination or for another route says little about this ingredient as taken
    if (single ? subs.length !== 1 : subs.length < 2) return -1
    if (!routes.some(x => x.includes(want))) return -1
    return (flat(r.openfda?.product_type).includes('PRESCRIPTION') ? 1e5 : 0)
      + (r.boxed_warning ? 2e4 : 0)
      + Math.min(flat(r.adverse_reactions).length, 15000)
  }
  const best = setId
    ? results.find(r => r.set_id === setId)
    : results.map(r => [score(r), r] as const).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0])[0]?.[1]
  if (!best) return null
  const sections = {
    boxed: flat(best.boxed_warning),
    contraindications: flat(best.contraindications),
    warnings: `${flat(best.warnings_and_cautions)} ${flat(best.warnings)}`.trim(),
    adverse: flat(best.adverse_reactions),
    careful: [best.pregnancy, best.nursing_mothers, best.do_not_use, best.ask_doctor, best.when_using, best.stop_use, best.pregnancy_or_breast_feeding, best.precautions, best.drug_interactions].map(flat).join(' ').trim(),
    // newer labels put the kidneys, older people and breastfeeding here
    populations: flat(best.use_in_specific_populations),
  }
  return {
    type: 'openfda',
    url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${best.set_id}`,
    label: `US drug label: ${flat(best.openfda?.generic_name).toLowerCase() || usName(id, name)}`,
    sections,
  }
}

const NAMES: Record<string, string> = {
  'medicines.org.uk': 'UK product information (eMC)', 'ema.europa.eu': 'European Medicines Agency',
  'hpra.ie': 'Irish product information (HPRA)', 'medsafe.govt.nz': 'New Zealand data sheet (Medsafe)', 'nhs.uk': 'NHS', 'pmda.go.jp': 'Japanese drug safety information (PMDA)', 'efda.gov.et': 'Ethiopian Food and Drug Authority, product summary',
  'verification.fda.gov.ph': 'Philippine FDA, package insert', 'tmda.go.tz': 'Tanzania Medicines and Medical Devices Authority, product summary', 'ipc.gov.in': 'India PvPI drug safety alert',
  'hres.ca': 'Health Canada product monograph',
}

/** Other regulators' pages: documents numbered like UK SmPCs are split by section number, other pages are one block. */
export function otherDoc(id: string, name: string): Doc | null {
  const path = cache('web', `${id}.other.json`)
  if (!existsSync(path)) return null
  const record = readJson(path)
  // text already taken out of a PDF is not read as HTML, so that "<1/10" survives
  const text = (record.pdf ? record.body.replace(/\u2019/g, "'") : htmlText(record.body.match(/<main[\s\S]*<\/main>/)?.[0] ?? record.body).replace(/\n#+ /g, '\n')).replace(/\s+/g, ' ')
  const host = Object.keys(NAMES).find(h => record.url.includes(h))!
  let sections: Record<string, string>
  if (/4\.3\.? ?Contraindications/i.test(text) && /4\.8\.? ?(Undesirable|Adverse)/i.test(text)) {
    const between = (from: RegExp, to: RegExp) => {
      const start = text.search(from)
      if (start < 0) return ''
      const rest = text.slice(start)
      const end = rest.slice(20).search(to)
      return end < 0 ? rest : rest.slice(0, end + 20)
    }
    sections = {
      contraindications: between(/(?<!sections? )4\.3\.? Contraindications/i, /(?<!sections? )4\.4\.? Special warnings/i),
      warnings: between(/(?<!sections? )4\.4\.? Special warnings/i, /(?<!sections? )4\.5\.? Interaction/i),
      // an amendment sheet may have no 4.6: the whole of it is then about taking care
      careful: between(/(?<!sections? )4\.6\.? (Fertility|Pregnancy)/i, /(?<!sections? )4\.8\.? (Undesirable|Adverse)/i) || text,
      adverse: between(/(?<!sections? )4\.8\.? (Undesirable|Adverse)/i, /(?<!sections? )4\.9\.? Overdose|B\. Package Leaflet/i),
    }
  } else if (/4\. Possible side effects/i.test(text)) {
    // a patient leaflet: each heading is named first in its contents list, so the last naming is the section itself
    const from = (re: RegExp) => [...text.matchAll(re)].at(-1)?.index ?? text.length
    const know = from(/2\. What you need to know before/gi), how = from(/3\. How to (take|use)/gi)
    const side = from(/4\. Possible side effects/gi), store = from(/5\. How to store/gi)
    sections = { warnings: text.slice(know, how), careful: text.slice(know, side), adverse: text.slice(side, store) }
  } else sections = { warnings: text, careful: text }
  return { type: 'other', url: record.url, label: `${NAMES[host]}: ${name.toLowerCase()}`, sections }
}
