// Split a pasted list into item lines, and drop the dosing words from each.
// Conservative: the name ends at the first token that can only be dosing instructions.
import { isNameWord } from './devanagari'

const DOSE_PATTERN = /^[\d½¼¾.]+(?:\/\d+)?(?:-[\d½¼¾.]+(?:\/\d+)?){2,3}$/ // 1-0-1, 1/2-0-1/2, 1-1-1-1, ½-0-½
// The same as a camera misreads it, with a letter for a digit and "x 7d" run on: "o0-0-1x7d", "1-o-1", "l-0-1"
const MISREAD_PATTERN = /^(?=.*\d)[\doil|½¼¾]{1,2}(?:-[\doil|½¼¾]{1,2}){2,3}(?:x\d*(?:d|days?|w|wks?)?)?$/
const SIG_WORDS = new Set([
  'od', 'bd', 'bid', 'tds', 'tid', 'qid', 'qds', 'hs', 'sos', 'stat', 'prn', 'ac', 'pc', 'qhs', 'qam', 'qpm',
  'daily', 'once', 'twice', 'thrice', 'x', 'for', 'after', 'before', 'with', 'morning', 'night', 'noon',
  'evening', 'bedtime', 'mane', 'nocte', 'weekly', 'alternate', 'subah', 'shaam', 'sham', 'raat', 'dopahar',
  'khane', 'khana', 'khali', 'roz', 'din', 'baar', 'times',
])
const SIG_TOKEN = /^(?:x\d+(?:d|days?|w|wks?|weeks?)?|\d+(?:d|days?|w|wks?)|q\d+h|\d+x)$/ // x5d, 5d, q8h, 3x
const DOSE_UNIT = /^(?:tabs?|tablets?|caps?|capsules?|rotacaps?|tsp|tbsp|ml|puffs?|drops?|sachets?|गोली|गोलियां|गोलियाँ|कैप्सूल|चम्मच|बूंद|बूंदें|बूँद|बूँदें|बार|एमएल)$/
const SMALL_COUNT = /^(?:[1-4१-४]|½|¼|¾|1\/2|1\.5|0\.5|एक|दो|तीन|चार|आधा|आधी)$/
// A liquid dose written as "5ml" or "5 ml" is dosing; larger numbers ("Syrup 100ml") are pack sizes and stay in the brand.
// with its misreadings: "5m]", "5mi", "s5ml"
const ML_GLUED = /^s?(\d+(?:\.\d+)?)m[l\]i1|!]$/
const ML_WORD = /^m[l\]i1|!]$/
/** A Hindi letter or vowel; Hindi digits do not count. */
const HINDI_LETTER = /[\u0904-\u0963\u0971-\u097F]/
const FORM_ONLY = /^(?:tab|tabs|tablet|tablets|cap|caps|capsule|capsules|syp|syr|syrup|inj|drops?|t|c)$/
const MAX_DOSE_ML = 20

/** Hindi words that say when or how often; written without nukta. */
const HINDI_SIG_WORDS = [
  'सुबह', 'सवेरे', 'शाम', 'रात', 'दोपहर', 'दिन', 'रोज', 'रोजाना', 'प्रतिदिन', 'हर', 'हफ्ते', 'सप्ताह', 'महीने',
  'खाने', 'खाना', 'भोजन', 'नाश्ते', 'खाली', 'सोते', 'सोने', 'बाद', 'पहले', 'जरूरत', 'बार',
]
for (const word of HINDI_SIG_WORDS) SIG_WORDS.add(word)

const plain = (word: string) => word.normalize('NFD').replace(/\u093C/g, '').normalize('NFC')

// Words that can open the dosing part after a comma ("..., after food", "..., empty stomach"), so no new line starts.
const SIG_CONTINUATION = new Set([
  ...SIG_WORDS, 'empty', 'food', 'meal', 'meals', 'water', 'milk', 'if', 'when', 'as', 'only', 'then', 'till', 'until',
  'both', 'left', 'right', 'each', 'in', 'on', 'at', 'every', 'per', 'one', 'two', 'three', 'half', 'continue', 'stop',
])

/** Does a comma-separated piece start like dosing rather than like the next medicine? */
function continuesSig(piece: string): boolean {
  const first = plain(piece.trim().toLowerCase()).split(/\s+/)[0] ?? ''
  return first === '' || /^[\d½¼¾(]/.test(first) || SIG_CONTINUATION.has(first) || SIG_TOKEN.test(first) || DOSE_UNIT.test(first) || DOSE_PATTERN.test(first)
}

/** "dolo 650 1-1-1 x 5 days, crocin advance sos" is two lines; "Pan 40 OD, before food" is one. */
function splitCommas(line: string): string[] {
  const out: string[] = []
  for (const piece of line.split(',')) {
    if (out.length && continuesSig(piece)) out[out.length - 1] += `,${piece}`
    else out.push(piece)
  }
  return out
}

/** "1." and "2)", and a bare number before "T" or "C". */
const NUMBERED = /^\s*\d{1,2}(?:[.)]\s*(?=\D)|\s+(?=[TC]\.?\s*[A-Za-z]{2}))/i
const dotted = (line: string) => line.replace(/^([TC])\s+(?=[A-Za-z]{2})/i, '$1. ')

export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n|;|।|॥/)
    .flatMap(splitCommas)
    .map((l) => {
      const numbered = NUMBERED.test(l)
      const rest = l.replace(NUMBERED, '').replace(/^\s*[-*•]\s+/, '').trim()
      // on a numbered line "T Pan" means a tablet of Pan, as "T. Pan" does
      return numbered ? dotted(rest) : rest
    })
    .filter((l) => l.length > 0)
}

export function splitBrandAndSig(line: string): { brand: string; sig: string } {
  const re = /\S+/g
  const tokens: { text: string; start: number }[] = []
  for (let m = re.exec(line); m; m = re.exec(line)) tokens.push({ text: m[0], start: m.index })
  const tok = (j: number) => {
    const t = tokens[j]?.text
    return t === undefined ? undefined : plain(t.toLowerCase().replace(/[.,:]+$/, ''))
  }
  /** Tokens used by an mL quantity at j ("5ml" = 1, "5 ml" = 2), 0 if none. */
  const mlAt = (j: number): number => {
    const t = tok(j)
    if (t === undefined) return 0
    const glued = ML_GLUED.exec(t)
    if (glued) return Number(glued[1]) <= MAX_DOSE_ML ? 1 : 0
    return /^\d+(?:\.\d+)?$/.test(t) && ML_WORD.test(tok(j + 1) ?? '') && Number(t) <= MAX_DOSE_ML ? 2 : 0
  }
  /** A dose quantity starts at j: "0.6 ml", "5ml", "1 tsp", "2 drops". */
  const doseAt = (j: number): boolean => {
    const t = tok(j)
    if (t === undefined) return false
    return mlAt(j) > 0 || (/^[\d½¼¾.]+(?:\/\d+)?$/.test(t) && DOSE_UNIT.test(tok(j + 1) ?? ''))
  }
  // "Tab Crocin 650 - बुखार होने पर": where an English name is followed by Hindi, the Hindi is not part of it
  let latinName = false
  let numbered = false
  for (let i = 1; i < tokens.length; i++) {
    const before = tok(i - 1)!
    latinName ||= /[a-z]{2}/.test(before) && !FORM_ONLY.test(before.replace(/\./g, ''))
    numbered ||= /\d/.test(before)
    const t = tok(i)!
    const next = tok(i + 1)
    const ml = mlAt(i)
    // after a strength even "के" is a word, not the letter K; a unit or "प्लस" still belongs to the name
    const hindiAfter = latinName && HINDI_LETTER.test(t) && (!isNameWord(t) || (numbered && !/^(?:एमजी|मिलीग्राम|एमएल|प्लस|फोर्ट|फोर्टे|गोली|टैबलेट|कैप्सूल|सिरप)$/.test(t)))
    const isSig =
      hindiAfter ||
      DOSE_PATTERN.test(t) ||
      MISREAD_PATTERN.test(t) ||
      SIG_WORDS.has(t) ||
      SIG_TOKEN.test(t) ||
      (SMALL_COUNT.test(t) && next !== undefined && DOSE_UNIT.test(next)) ||
      // a small mL amount is the dose, unless another dose follows it ("drops 15ml 0.6 ml": 15 mL is the pack)
      (ml > 0 && !doseAt(i + ml))
    if (isSig) {
      // "Storvas 20 at night" is cut at "night", which leaves the "at"
      const brand = line.slice(0, tokens[i].start).trim().replace(/(?<=\S)\s+(?:at|in|on|the|and|to|every|each)$/i, '')
      return { brand, sig: line.slice(tokens[i].start).trim() }
    }
  }
  return { brand: line.trim(), sig: '' }
}

/** Hindi often says the time first: "सुबह डोलो 650". */
function dropLeadingHindiSig(line: string): string {
  const words = line.split(/\s+/)
  while (words.length > 1 && HINDI_SIG_WORDS.includes(plain(words[0]))) words.shift()
  return words.join(' ')
}

/** The names in a pasted list, one per item, without dosing words. */
export function parseList(text: string): string[] {
  return splitLines(text)
    .map((line) => {
      const { brand, sig } = splitBrandAndSig(dropLeadingHindiSig(line))
      // so does "T" on a line that says when to take it
      return (sig ? dotted(brand) : brand).replace(/[\s,.:;-]+$/, '')
    })
    .filter((name) => name.length > 0)
}
