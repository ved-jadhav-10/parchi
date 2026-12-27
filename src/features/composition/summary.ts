import type { Ingredient, Lang } from '../../shared/types'
import { translate, unitName } from '../../shared/i18n/translate'
import { ingredientName, strengthOf, type Reference, type Strength } from './view'

export function strengthText(lang: Lang, s: Strength): string {
  if (s.kind === 'unknown') return translate(lang, 'strengthUnknown')
  const amount = `${s.amount} ${unitName(lang, s.unit)}`
  if (s.per === 'unit') return amount
  const per = s.per === '5ml' ? translate(lang, 'per5ml') : translate(lang, 'perMl', { ml: s.per })
  return lang === 'hi' ? `${per} ${amount}` : `${amount} ${per}`
}

/** One line to tell look-alikes apart: "Ibuprofen 400 mg + Paracetamol 325 mg". */
export function shortComposition(lang: Lang, ingredients: Ingredient[], form: string | undefined, ref: Reference['ingredients']): string {
  return ingredients
    .map((i) => {
      const s = strengthOf(i, form, ref)
      const name = ingredientName(i.id, ref)
      return s.kind === 'unknown' ? name : `${name} ${strengthText(lang, s)}`
    })
    .join(' + ')
}
