// Devanagari -> Latin, enough for brand names typed in Hindi script, e.g. "डोलो 650".


const CONSONANTS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'f', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh',
  ष: 'sh', स: 's', ह: 'h',
}
const VOWELS: Record<string, string> = {
  अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o',
}
const MATRAS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o',
}
const VIRAMA = '्'
const NUKTA = '\u093C'
const DIGITS = '०१२३४५६७८९'

export const DEVANAGARI = /[\u0900-\u097F]/

/** Spellings that Hindi script cannot tell apart ("क्रोसिन" transliterates to "krosin", the brand is "Crocin"). */
export const foldSpelling = (s: string) =>
  s.replace(/c(?=[eiy])/g, 's').replace(/c(?!h)/g, 'k').replace(/ph/g, 'f').replace(/ai/g, 'a')
    .replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/([a-z])\1/g, '$1')

/**
 * A much coarser fold, only for matching Hindi spellings of ingredient names: Hindi writes English vowels in many ways
 * ("पैरासिटामोल" = "pairasitamol"), so only the consonants and a leading vowel are kept.
 */
export function soundKey(latin: string): string {
  const s = latin
    .replace(/ph/g, 'f').replace(/th/g, 't').replace(/ck/g, 'k').replace(/ch(?=[lr])/g, 'k').replace(/x/g, 'ks')
    .replace(/c(?=[eiy])/g, 's').replace(/c(?!h)/g, 'k').replace(/q/g, 'k').replace(/z/g, 'j').replace(/w/g, 'v')
    .replace(/m(?=[bp])/g, 'n')
  const head = /^[aeiouy]/.test(s) ? 'a' : ''
  return head + s.replace(/[aeiouy]/g, '').replace(/(.)\1/g, '$1')
}

/** Unit and dosage-form words written in Hindi, so that they are read like their English forms. */
const HINDI_WORDS: [RegExp, string][] = [
  [/मिलीग्राम|एमजी/g, 'mg'],
  [/एमएल/g, 'ml'],
  [/टैबलेट|टेबलेट|गोली/g, ' tablet '],
  [/कैप्सूल/g, ' capsule '],
  [/सिरप/g, ' syrup '],
]

/** Words that are part of brand names. */
const NAME_WORDS: Record<string, string> = { प्लस: 'plus', फोर्ट: 'forte', फोर्टे: 'forte', एडवांस: 'advance', कोल्ड: 'cold' }

/** English letters as they are spelled out in Hindi: "पैन डी" = Pan D, "मोंटेयर एलसी" = Montair LC. */
const LETTERS: Record<string, string> = {
  ए: 'a', बी: 'b', सी: 'c', डी: 'd', ई: 'e', एफ: 'f', एफ़: 'f', जी: 'g', एच: 'h', एचे: 'h', आई: 'i', जे: 'j', के: 'k',
  एल: 'l', एम: 'm', एन: 'n', ओ: 'o', पी: 'p', क्यू: 'q', आर: 'r', एस: 's', टी: 't', यू: 'u', वी: 'v', डब्ल्यू: 'w',
  एक्स: 'x', वाई: 'y', जेड: 'z', ज़ेड: 'z',
}
const LETTER_NAMES = Object.keys(LETTERS).sort((a, b) => b.length - a.length)

/** The letters a word spells out, or null when it is not made of letter names only. */
function spelledLetters(word: string): string | null {
  if (!word) return ''
  for (const name of LETTER_NAMES) {
    if (!word.startsWith(name)) continue
    const rest = spelledLetters(word.slice(name.length))
    if (rest !== null) return LETTERS[name] + rest
  }
  return null
}

export function replaceHindiWords(text: string): string {
  if (!DEVANAGARI.test(text)) return text
  return HINDI_WORDS.reduce((t, [re, to]) => t.replace(re, to), text)
    .split(/([\s\-+]+)/)
    // The first word is the brand itself, never a row of letters.
    .map((word, i) => (i === 0 ? word : (NAME_WORDS[word] ?? (word && spelledLetters(word)) ?? word) || word))
    .join('')
}

/** Whether a Hindi word after the first belongs to a name: "प्लस", a unit, a form, or letters spelled out ("डी"). */
export const isNameWord = (word: string): boolean => !/[\u0904-\u0963\u0971-\u097F]/.test(replaceHindiWords(`x ${word}`))

export function transliterateDevanagari(text: string): string {
  if (!/[ऀ-ॿ]/.test(text)) return text
  const chars = [...text.normalize('NFD').normalize('NFC')]
  let out = ''
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]
    let next = chars[i + 1]
    if (CONSONANTS[c] !== undefined) {
      // The nukta is taken with its consonant, or it would split it from the vowel sign. "ज़" is z.
      let sound = CONSONANTS[c]
      if (next === NUKTA) {
        if (c === 'ज') sound = 'z'
        next = chars[++i + 1]
      }
      out += sound
      if (next === VIRAMA) { i++; continue }
      if (next && MATRAS[next] !== undefined) { out += MATRAS[next]; i++; continue }
      // inherent "a", dropped at the end of a word (schwa deletion: "डोलो" -> "dolo", "पैन" -> "pain")
      const atWordEnd = !next || !/[ऀ-ॿ]/.test(next) || next === 'ं' || next === 'ँ'
      if (!atWordEnd) out += 'a'
    } else if (VOWELS[c] !== undefined) out += VOWELS[c]
    else if (c === 'ं' || c === 'ँ') out += 'n'
    else if (c === 'ः') out += 'h'
    else if (DIGITS.includes(c)) out += String(DIGITS.indexOf(c))
    else if (c === 'ऽ' || c === NUKTA) continue
    else out += c
  }
  return out
}

