# Parchi: plan and conventions

Parchi tells people in India what is in the medicines and Ayurvedic products they take, what side effects those can have, and what clashes when taken together. Free, non-commercial, for the general public. English and Hindi.

## Product rules

1. **Never say "safe", "approved" or "no interactions".** Say what was checked and what was found. Nothing found is worded "Nothing found in the data we have".
2. **Unknown stays unknown.** Missing data is shown as missing. Never guess a composition, side effect or strength.
3. **Every clinical claim has a source** (label + URL). Never write a clinical fact from memory without opening a source that states it.
4. **Not clinically reviewed.** No expert has checked the data. The app says so, visibly.
5. **No dosing advice.** Never tell someone to stop, start or change a medicine; say "talk to your doctor or pharmacist".
6. **Private.** No backend, accounts, analytics or API keys. What the user types, saves or scans never leaves the device.
7. **Evidence is graded.** `established` (regulator label or monograph, measurement study, multicentre series) or `limited` (small study, case reports). Animal or lab-only evidence is left out.

## v1 scope

Add items (autocomplete, paste a list, misspellings, Hindi script), composition, side effects, check together, scan (PDF text and photos of printed text, on device, always confirmed by the user), save on device, print, Sources page.

Not in v1: accounts, dose limits, handwriting, AI services, QR and barcodes, questions about age, pregnancy or conditions ("who should be careful" is shown to everyone instead).

## Stack

React, TypeScript (strict), Vite, plain CSS with design tokens, Vitest, Playwright, Vercel (static). Data scripts are TypeScript run by Node 22 (`node --experimental-strip-types`). No Python. Ask before adding a dependency that is not listed here: `fastest-levenshtein`, `double-metaphone`, `pdfjs-dist`, `tesseract.js`, `vite-plugin-pwa`, `@fontsource-variable/plus-jakarta-sans`, a Devanagari font from `@fontsource`.

## Structure

```
src/
  app/              shell, routes, error boundary
  features/
    identify/       text -> medicine, herb or formulation
    composition/    what is in it
    side-effects/
    cross-check/    duplicates, interactions, herb rules, banned combinations
    my-list/        add, save, print
    scan/           PDF and photo -> suggested items
  shared/           types, i18n, data loading, small UI pieces, styles
data/
  curated/          hand-checked tables, each row with a source
  scripts/          fetch, build, validate
  cache/            raw downloads (gitignored)
public/data/        built JSON the app loads
tests/e2e/          Playwright
```

- A feature folder holds its own logic, UI, CSS and tests, and exposes only `index.ts`. Features import each other only through `index.ts`. `shared/` never imports from `features/`.
- Logic is pure TypeScript with no React, so it can be tested without a browser.
- Logic never returns sentences. It returns codes with parameters; `shared/i18n` turns them into English or Hindi.

## Contracts

```ts
type Lang = 'en' | 'hi'
interface Localized { en: string; hi: string }
interface Source { label: string; url: string }

interface Ingredient {
  id: string                 // canonical slug, e.g. "paracetamol"
  mg: number                 // 0 when unknown or not in mg
  per_volume_ml?: number
  per_volume_assumed?: boolean
  other_unit?: { unit: string; amount: number }
  strength_unknown?: boolean
}

type ItemKind = 'brand' | 'generic' | 'herb' | 'formulation' | 'ayurvedic_product' | 'unknown'
interface Note { code: string; params?: Record<string, string | number> }

interface IdentifiedItem {
  raw: string
  kind: ItemKind
  name: string | null        // display name, brand names always in Latin script
  form?: string
  ingredients: Ingredient[]  // medicines
  herbs: string[]            // herb ids; empty for medicines
  ayurveda_id?: string       // id in ayurveda.json for a herb, formulation or product
  status: 'sure' | 'confirm' | 'unknown'   // 'confirm' = ask the user before using it
  composition_complete: boolean
  notes: Note[]
  candidates: { name: string; form?: string; kind: ItemKind; ingredients: Ingredient[] }[]
}
```

### Built data files (`public/data/`)

| File | Shape |
|---|---|
| `brands.json`, `ingredients.json`, `banned_fdc.json`, `ddi.json` | as in parchi-test |
| `compounds.json` | `{ schema: 1, source, compounds: { [ingredientId]: { cid, formula, weight, kind: 'compound' } \| { kind: 'mixture' \| 'biologic' \| 'not_found', reason } } }` |
| `ayurveda.json` | `{ schema: 1, herbs, formulations, products, ambiguous, form_words }`, built from `data/curated/ayurveda/` |
| `side_effects.json` | `{ schema: 1, terms: { [termId]: Localized }, items: { [ingredientOrHerbId]: { common: termId[], serious: termId[], careful: termId[], sources: Source[], reviewed: false } } }` |
| `herb_safety.json` | `{ schema: 1, terms, herbs, rules, hazards }`: herb side effects, herb and medicine clashes, notices for metals and toxic plants |
| `interaction_rules.json` | `{ schema: 1, rules, classes }`: curated medicine interactions, each with sources, built from `data/curated/interactions/` |

## Slices

| # | Slice | Status |
|---|---|---|
| 1 | Type a medicine, see its composition | live |
| 2 | The same for Ayurveda | live |
| 3 | Side effects for both | live |
| 4 | Check together | live |
| 5 | Scan a PDF or photo | live |
| 6 | Save, print, mobile, accessibility, offline, Sources page | live |
| 7 | Home page in the look of the first Parchi, with a silent film made from the app, in both languages | live |

A slice is done when its tests, the typecheck and the build pass and it has been looked at in a browser in both languages.

## Data licences

- PubChem and openFDA: public domain.
- Brand list: junioralive/Indian-Medicine-Dataset, labelled MIT, scraped from 1mg. Use names and compositions only; do not use its descriptions or side-effect text.
- DDInter 2.0: CC BY-NC-SA 4.0, non-commercial, credit required.
- Do not bulk-copy IMPPAT, MSK About Herbs or Natural Medicines. Citing a page is fine.
