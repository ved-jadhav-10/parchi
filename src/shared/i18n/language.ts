import type { Lang } from '../types'

const KEY = 'parchi.lang'

/** The saved choice, else Hindi for a browser whose first language is Hindi, else English. */
export function pickLang(saved: string | null, browser: readonly string[]): Lang {
  if (saved === 'en' || saved === 'hi') return saved
  return browser[0]?.toLowerCase().startsWith('hi') ? 'hi' : 'en'
}

export function initialLang(): Lang {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(KEY)
  } catch {
    // storage can be blocked; the browser language still applies
  }
  return pickLang(saved, navigator.languages ?? [navigator.language])
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    // not remembered, nothing else to do
  }
}
