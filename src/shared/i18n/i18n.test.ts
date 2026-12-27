import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { classNames } from './classes'
import { formNames } from './forms'
import { pickLang } from './language'
import { messages } from './messages'
import { discontinuedWithAlternatives, noteMessages } from './notes'
import { unitNames } from './units'
import { noteText } from './translate'

const data = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))
const all = { ...messages, ...noteMessages, ...formNames, ...classNames, ...unitNames, discontinuedWithAlternatives }
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()

describe('i18n completeness', () => {
  it('has both languages, with the same placeholders', () => {
    for (const [key, m] of Object.entries(all)) {
      expect(m.en.trim(), key).not.toBe('')
      expect(m.hi.trim(), key).not.toBe('')
      expect(placeholders(m.hi), key).toEqual(placeholders(m.en))
    }
  })

  it('never says safe or approved, and never shouts', () => {
    for (const [key, m] of Object.entries(all)) expect(`${m.en} ${m.hi}`, key).not.toMatch(/\b(safe|approved)\b|सुरक्षित|!/i)
  })

  it('names every dosage form, drug class and unit in the data', () => {
    const brands = data('brands.json')
    for (const form of brands.forms) expect(formNames, form).toHaveProperty(form)
    for (const p of Object.values(data('ayurveda.json').products)) {
      expect(Object.keys(formNames)).toContain((p as { form: string }).form)
    }
    const classes = Object.values(data('ingredients.json').ingredients).flatMap((i) => (i as { classes?: string[] }).classes ?? [])
    for (const cls of classes) expect(classNames, cls).toHaveProperty(cls)
    for (const entry of brands.compositions.flat()) {
      const unit = entry[3]
      if (unit && unit !== '~' && unit !== '?') expect(Object.keys(unitNames), unit).toContain(unit)
    }
  })

  it('translates form names inside notes', () => {
    expect(noteText('hi', { code: 'form_not_found', params: { form: 'gel', name: 'X', matched_form: 'tablet' } })).toContain('गोली')
    expect(noteText('en', { code: 'nope' })).toBeNull()
  })

  it('prefers the saved language over the browser', () => {
    expect(pickLang('en', ['hi-IN'])).toBe('en')
    expect(pickLang(null, ['hi-IN', 'en'])).toBe('hi')
    expect(pickLang(null, ['en-IN', 'hi'])).toBe('en')
  })
})

describe('wording for a name we do not have', () => {
  it('never says we read it as something', () => {
    const text = noteText('en', { code: 'read_as_maybe_missing', params: { raw: 'Crosin', name: 'Erostin' } })
    expect(text).toBe('We don’t have this name. Similar names:')
  })
})
