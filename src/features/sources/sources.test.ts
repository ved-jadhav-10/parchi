import { describe, expect, it } from 'vitest'
import { sourceFacts } from '../../../data/scripts/source-facts-lib'
import { sourcesMessages } from '../../shared/i18n/sources'
import facts from './facts.json'

describe('Sources page', () => {
  it('shows counts and dates that match the data (run data/scripts/build-source-facts.ts if not)', () => {
    expect(facts).toEqual(sourceFacts(process.cwd()))
  })

  it('has both languages with the same placeholders, and makes no promise', () => {
    for (const [key, m] of Object.entries(sourcesMessages)) {
      expect(m.hi.trim(), key).not.toBe('')
      expect((m.hi.match(/\{\w+\}/g) ?? []).sort(), key).toEqual((m.en.match(/\{\w+\}/g) ?? []).sort())
      expect(`${m.en} ${m.hi}`, key).not.toMatch(/\b(safe|approved)\b|सुरक्षित|!/i)
    }
  })
})
