import type { Lang, Note } from '../types'
import { classNames } from './classes'
import { formNames } from './forms'
import { messages, type MessageKey } from './messages'
import { discontinuedWithAlternatives, noteMessages } from './notes'
import { unitNames } from './units'

export type Params = Record<string, string | number>

export const fill = (template: string, params: Params = {}): string =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in params ? String(params[key]) : whole))

export const translate = (lang: Lang, key: MessageKey, params?: Params): string => fill(messages[key][lang], params)

const has = <T extends object>(map: T, key: string): key is Extract<keyof T, string> => Object.hasOwn(map, key)
const readable = (id: string) => id.replace(/_/g, ' ')

export const formName = (lang: Lang, form: string): string => (has(formNames, form) ? formNames[form][lang] : readable(form))
export const className = (lang: Lang, cls: string): string => (has(classNames, cls) ? classNames[cls][lang] : readable(cls))
export const unitName = (lang: Lang, unit: string): string => unitNames[unit]?.[lang] ?? readable(unit)

/** A note from the matcher as a sentence; null for a code this build does not know. */
export function noteText(lang: Lang, note: Note): string | null {
  if (!has(noteMessages, note.code)) return null
  const params: Params = { ...note.params }
  for (const key of ['form', 'matched_form']) if (key in params) params[key] = formName(lang, String(params[key]))
  const message = note.code === 'discontinued' && params.alternatives ? discontinuedWithAlternatives : noteMessages[note.code]
  return fill(message[lang], params)
}
