// Combinations banned by the Indian government. Ported from parchi-test: the set of active ingredients
// must equal the banned set, and strengths and dosage form must match when the notification names them.
import type { BannedData, BannedEntry } from '../../shared/data'
import type { Line } from './lines'
import { routeOf } from '../../shared/routes'
import type { CrossCheckData, Finding } from './types'

function formMatches(banned: BannedData, entry: BannedEntry, form: string): boolean {
  const rule = entry.form ? banned.form_rules[entry.form] : undefined
  if (!rule) return true
  if (rule.routes && !rule.routes.includes(routeOf(form))) return false
  return !rule.forms || rule.forms.includes(form)
}

export function bannedFindings(lines: Line[], data: CrossCheckData): Finding[] {
  const banned = data.banned
  if (!banned) return []
  const excipient = new Set(banned.excipient_like)
  const setOf = (ids: string[]) => [...new Set(ids)].filter((id) => !excipient.has(id)).sort().join('|')
  const bySet = new Map<string, BannedEntry[]>()
  for (const e of banned.entries) bySet.set(setOf(e.ingredients), [...(bySet.get(setOf(e.ingredients)) ?? []), e])
  const listUrls = (banned as BannedData & { lists?: { list: string; source: string }[] }).lists ?? []

  return lines.flatMap((line) => {
    const ids = line.ingredients.filter((id) => !excipient.has(id))
    if (ids.length < 2) return [] // a fixed dose combination has at least two
    const hits = (bySet.get(ids.join('|')) ?? []).filter(
      (entry) =>
        formMatches(banned, entry, line.item.form ?? '') &&
        Object.entries(entry.strengths_mg ?? {}).every(([id, mg]) => {
          const ing = line.item.ingredients.find((i) => i.id === id)
          return !!ing && !ing.strength_unknown && Math.abs(ing.mg - mg) < 1e-6
        }),
    )
    // The same combination can be listed twice; the newest notification is the one to show.
    const newest = [...hits].sort((p, q) => q.date.localeCompare(p.date) || p.so.localeCompare(q.so))[0]
    if (!newest) return []
    const { so, date, list, text } = newest
    const url = listUrls.find((l) => l.list === list)?.source
    return [{
      code: 'banned_combination' as const, id: `banned:${line.index}:${so}`, severity: 'major' as const, evidence: 'established' as const,
      items: [line.index], ingredients: ids, herbs: [],
      notification: { so, date, list, text }, certain: line.item.composition_complete,
      sources: url ? [{ label: `${list}, ${so}`, url }] : [],
    }]
  })
}
