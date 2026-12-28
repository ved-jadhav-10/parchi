// What the home page shows as examples. sample.test.ts runs every name through the real matcher and data.
export const SHARED_INGREDIENT = 'Paracetamol'

export interface SampleRow {
  typed: string
  ingredient?: { name: string; amount?: number; unit?: 'mg' | 'mcg' }
  /** further ingredients, not named on the slip */
  more?: number
  herb?: boolean
}

/** The slip in the hero. */
export const SLIP: SampleRow[] = [
  { typed: 'Dolo 650', ingredient: { name: SHARED_INGREDIENT, amount: 650, unit: 'mg' } },
  { typed: 'Sinarest', ingredient: { name: SHARED_INGREDIENT }, more: 2 },
  { typed: 'Thyronorm 50', ingredient: { name: 'Levothyroxine', amount: 50, unit: 'mcg' } },
  { typed: 'Ashwagandha', herb: true },
]
/** The two names on the slip that share an ingredient. */
export const SLIP_PAIR = ['Dolo 650', 'Sinarest'] as const

/** Three names that never say what they share: as typed, and as read. */
export const THREE = [
  { typed: 'dolo 650', name: 'Dolo 650', mg: 650 },
  { typed: 'crocin cold n flu max', name: 'Crocin Cold & Flu Max', mg: 500 },
  { typed: 'zerodol p', name: 'Zerodol-P', mg: 325 },
]
