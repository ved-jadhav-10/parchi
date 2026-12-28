// The counts and dates the Sources page shows, read from the data itself so that they cannot go stale.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export function sourceFacts(root: string) {
  const text = (path: string) => readFileSync(join(root, path), 'utf8')
  const data = (name: string) => JSON.parse(text(`public/data/${name}.json`))
  const count = (table: object) => Object.keys(table).length
  /** the latest date written anywhere in these curated files */
  const latest = (...paths: string[]) =>
    paths.flatMap((p) => text(p).match(/\b20\d\d-\d\d-\d\d\b/g) ?? []).sort().at(-1)!

  const brands = data('brands')
  const compounds = data('compounds')
  const sideEffects = Object.entries<{ no_data?: boolean; common?: string[]; serious?: string[] }>(data('side_effects').items)
  const ayurveda = data('ayurveda')
  const safety = data('herb_safety')
  const banned = data('banned_fdc')
  const ddi = data('ddi')
  const ayurvedaDir = 'data/curated/ayurveda'

  return {
    brands: { entries: brands.brands.length, byHand: count(brands.curated), ingredients: brands.ingredients.length, checkedByHand: latest('data/curated/extra_brands.csv') },
    formulas: {
      count: Object.values<{ kind: string }>(compounds.compounds).filter((c) => c.kind === 'compound').length,
      checked: compounds.source.fetched_on as string,
    },
    sideEffects: {
      // an ingredient may have an entry for each route it has data for
      ingredients: new Set(sideEffects.filter(([, i]) => i.common?.length || i.serious?.length).map(([key]) => key.split('@')[0])).size,
      checked: latest('data/curated/side-effects/evidence.csv'),
    },
    interactions: {
      rules: data('interaction_rules').rules.length,
      pairs: ddi.pairs.length,
      ddiIngredients: ddi.ingredients.length,
      checked: latest('data/curated/interactions/rules.json'),
    },
    ayurveda: {
      herbs: count(ayurveda.herbs),
      recipes: count(ayurveda.formulations),
      products: count(ayurveda.products),
      checked: latest(...readdirSync(join(root, ayurvedaDir)).filter((f) => f.endsWith('.json') && f !== 'safety.json').map((f) => `${ayurvedaDir}/${f}`)),
    },
    herbSafety: { rules: safety.rules.length, notices: safety.hazards.length, checked: latest(`${ayurvedaDir}/safety_evidence.csv`) },
    banned: {
      entries: banned.entries.length,
      lists: (banned.lists as { date: string }[]).map((l) => l.date).sort(),
    },
  }
}
