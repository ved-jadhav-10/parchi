// Shared by the fetch, build and validate scripts for interaction rules.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const root = new URL('../../', import.meta.url)
export const path = (rel: string): string => fileURLToPath(new URL(rel, root))
export const readJson = <T = any>(rel: string): T => JSON.parse(readFileSync(path(rel), 'utf8')) as T

export const cacheDir = path('data/cache/interactions')
export const cachePath = (key: string): string => path(`data/cache/interactions/${key}.txt`)
export const readLabels = (): Record<string, { label: string; url: string }> => readJson('data/curated/interactions/labels.json')

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', reg: '®' }

/** Markup to one line of plain text. Inline tags join their neighbours; block tags leave a space. */
export function htmlToText(markup: string): string {
  return markup
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/?(sup|sub|content|linkhtml|b|i|em|strong|span|a|u)\b[^>]*>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex: string, n: string) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
}

/** How quotes are compared: case, spacing, curly quotes and dashes do not matter; words do. */
export const normalise = (text: string): string =>
  text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:)])/g, '$1')
    .replace(/\( /g, '(')
    .toLowerCase()
    .trim()

export interface CuratedRule {
  id: string
  a: string[]
  b: string[]
  c?: string[]
  severity: 'major' | 'moderate'
  kind: 'adds_effect' | 'reduces_effect' | 'raises_level' | 'contraindicated'
  reduces?: string[]
  non_systemic?: string[]
  effect: { en: string; hi: string }
  sources: { label: string; url: string }[]
  evidence: { source_url: string; quote: string; covers: string[] }[]
  checked_on: string
  reviewed: false
}

export const readRules = (): CuratedRule[] => readJson<{ rules: CuratedRule[] }>('data/curated/interactions/rules.json').rules

export interface CuratedClass {
  class: string
  sources: { label: string; url: string }[]
  evidence: { source_url: string; quote: string }[]
  checked_on: string
  reviewed: false
}

export const readClasses = (): CuratedClass[] => readJson<{ classes: CuratedClass[] }>('data/curated/interactions/classes.json').classes

/** The file the app loads: the curated rows without the label quotes, sorted so the output is stable. */
export function builtRules(rules: CuratedRule[], classes: CuratedClass[]): string {
  const out = [...rules]
    .sort((x, y) => (x.id < y.id ? -1 : 1))
    .map(({ evidence: _evidence, ...rule }) => rule)
  const groups = [...classes].sort((x, y) => (x.class < y.class ? -1 : 1)).map(({ evidence: _evidence, ...group }) => group)
  return JSON.stringify({ schema: 1, rules: out, classes: groups }) + '\n'
}
