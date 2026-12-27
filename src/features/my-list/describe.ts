import { translate } from '../../shared/i18n'
import type { Lang } from '../../shared/types'
import { describeAyurvedic, isAyurvedic, shortComposition, type Reference } from '../composition'
import type { Choice } from './state'

/** One short line for a suggestion, candidate or question, so that look-alikes can be told apart. */
export function describeChoice(lang: Lang, c: Choice, reference: Reference): string {
  if (!isAyurvedic(c.kind)) return shortComposition(lang, c.ingredients, c.form, reference.ingredients)
  const d = reference.ayurveda && describeAyurvedic(lang, c, reference.ayurveda)
  if (!d) return ''
  switch (d.kind) {
    case 'latin':
      return d.latin
    case 'shared':
      return translate(lang, 'sharedName')
    case 'preparation':
      return translate(lang, 'preparationOf', { names: d.names.join(', ') })
    case 'product':
      return translate(lang, 'productBy', { maker: d.maker })
  }
}
