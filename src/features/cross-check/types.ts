import type { AyurvedaData, BannedData, DdiIndex, HerbSafetyData, IngredientsData, InteractionKind, InteractionRulesData } from '../../shared/data'
import type { Source } from '../../shared/types'

/** Everything the check reads. A missing table is reported in `coverage.unavailable`, never ignored. */
export interface CrossCheckData {
  ingredients: IngredientsData
  rules?: InteractionRulesData
  /** only needed when there are two or more items */
  ddi?: DdiIndex
  banned?: BannedData
  herbSafety?: HerbSafetyData
  ayurveda?: AyurvedaData
}

/** Listed most important first; findings come out in this order. */
export const FINDING_CODES = [
  'duplicate_ingredient',
  'interaction',
  'herb_interaction',
  'same_class',
  'banned_combination',
  'hazard',
] as const
export type FindingCode = (typeof FINDING_CODES)[number]

export type FindingSeverity = 'major' | 'moderate' | 'notice'

interface Base {
  /** stable for the same items, usable as a list key */
  id: string
  severity: FindingSeverity
  /** 'database': listed by DDInter, with no explanation of its own */
  evidence: 'established' | 'limited' | 'database'
  /** indexes into the items passed to checkTogether */
  items: number[]
  ingredients: string[]
  herbs: string[]
  sources: Source[]
}

export type Finding = Base &
  (
    | { code: 'duplicate_ingredient' }
    | {
        code: 'interaction'
        /** empty when only DDInter lists the pair */
        ruleIds: string[]
        kind?: InteractionKind
        /** ingredients that may work less well */
        reduces: string[]
        /** set when the two are also of the same class */
        classId?: string
      }
    | {
        code: 'herb_interaction'
        ruleIds: string[]
        /** the herb is inside a mixture or product, so the amount may be small */
        smallAmountPossible: boolean
      }
    | { code: 'same_class'; classId: string }
    | {
        code: 'banned_combination'
        notification: { so: string; date: string; list: string; text: string }
        /** false: the composition may be incomplete, so say "may match" */
        certain: boolean
      }
    | { code: 'hazard'; hazardId: string }
  )

export type NotCheckedReason = 'unknown_item' | 'unconfirmed_item'
export type GapReason =
  | 'ingredient_not_in_ddinter' // `id` is the ingredient
  | 'herb_no_data' // `id` is the herb
  | 'incomplete_composition'
  | 'unlisted_ingredients' // a mixture holds things that are not herbs the app knows
  | 'skin_eye_ear_not_checked' // only checked where a curated rule says so
export type UnavailableData = 'interactions' | 'interaction_rules' | 'herb_safety' | 'banned'

export interface Coverage {
  notChecked: { item: number; reason: NotCheckedReason }[]
  gaps: { item: number; reason: GapReason; id?: string }[]
  unavailable: UnavailableData[]
  /** DDInter's download does not hold every pair; true whenever it was used */
  databaseIncomplete: boolean
  /** two or more herbal items: herbs are not checked against each other */
  herbPairsNotChecked: boolean
}

export interface CrossCheckResult {
  findings: Finding[]
  /** moderate interactions, to be shown lower down */
  moderate: Finding[]
  coverage: Coverage
}
