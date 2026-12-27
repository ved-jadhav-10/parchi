// Ingredient name canonicalisation; must stay in step with the data build (checked against ingredients.json examples).

const QUALIFIER_RE =
  /\s*\((?:as|eq\.?|equivalent|expressed|in the form)[^)]*\)|\s+as\s+.*$|\s+eq\.?\s*to\b.*$|\s+equivalent to\b.*$/i
const PREFIX_RE = /^(?:combikit of|dried|light|heavy|purified|precipitated|exsiccated|colloidal)\s+/

export function normaliseText(raw: string): string {
  let t = (raw ?? '').toLowerCase().trim()
  t = t.replace(/&/g, ' and ').replace(/’/g, "'")
  t = t.replace(/sulph/g, 'sulf').replace(/aluminum/g, 'aluminium')
  t = t.replace(/\//g, ' ') // "Paracetamol/Acetaminophen"
  t = t.replace(/\s*-\s*/g, '-')
  t = t.replace(/\s+/g, ' ')
  return t.replace(/^[ .,;]+|[ .,;]+$/g, '')
}

function stripQualifiers(text: string): string {
  let t = text.replace(QUALIFIER_RE, '')
  t = t.replace(/\s*\([^)]*\)/g, '')
  t = t.replace(/\s+from\s+.*$/, '')
  t = t.trim().replace(PREFIX_RE, '')
  return t.replace(/\s+/g, ' ').replace(/^[ .,;]+|[ .,;]+$/g, '')
}

function stripSaltWords(text: string, saltWords: Set<string>, inorganicBases: Set<string>): string {
  const words = text.split(' ')
  if (words.length >= 2 && inorganicBases.has(words[0])) return text
  while (words.length > 1 && saltWords.has(words[words.length - 1])) words.pop()
  return words.join(' ')
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

export interface CanonicalTables {
  aliases: Record<string, string>
  saltWords: Set<string>
  inorganicBases: Set<string>
}

/** Alias table first, then strip qualifiers and salts, else a slug. */
export function canonicalize(raw: string, t: CanonicalTables): string | null {
  const text = normaliseText(raw)
  if (!text) return null
  if (t.aliases[text]) return t.aliases[text]
  const stripped = stripQualifiers(text)
  if (t.aliases[stripped]) return t.aliases[stripped]
  const base = stripSaltWords(stripped, t.saltWords, t.inorganicBases)
  if (t.aliases[base]) return t.aliases[base]
  return slugify(base || stripped) || null
}
