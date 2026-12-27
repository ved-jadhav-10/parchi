// The check never calls anything safe or approved, and never tells anyone to stop, start or change a medicine.
import { describe, expect, it } from 'vitest'
import rulesRaw from '../../../public/data/interaction_rules.json?raw'
import { checkTogether } from './check'
import { med, realData } from './testing'

const BANNED = /\b(safe|safely|safety|approved|no interactions?|stop|start|change|reduce your)\b|सुरक्षित|मंज़ूर|मंजूर|अनुमोदित|बंद कर|शुरू कर/i

describe('wording', () => {
  it('has no banned words in any curated effect', () => {
    const { rules } = JSON.parse(rulesRaw) as { rules: { id: string; effect: { en: string; hi: string } }[] }
    for (const r of rules) {
      expect(r.effect.en, r.id).not.toMatch(BANNED)
      expect(r.effect.hi, r.id).not.toMatch(BANNED)
      expect(r.effect.hi, r.id).toMatch(/[\u0900-\u097f]/)
    }
  })

  it('returns codes and ids, not sentences, when nothing is found', () => {
    const result = checkTogether([med('pantoprazole'), med('cetirizine')], realData())
    expect(result.findings).toEqual([])
    expect(JSON.stringify(result)).not.toMatch(BANNED)
  })
})
