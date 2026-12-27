// Screen readers pronounce a run of text in the language it is marked as. Names stay in Latin letters on the Hindi
// screens, and a name typed in Hindi can stand on an English one, so those runs are marked.
import { Fragment } from 'react'
import { useI18n } from '../i18n'

const LATIN = /([A-Za-z\u00C0-\u024F](?:[A-Za-z\u00C0-\u024F0-9 .,'’&+\-/()%]*[A-Za-z\u00C0-\u024F0-9)%])?)/
const DEVANAGARI = /([\u0900-\u097F](?:[\u0900-\u097F\u200C\u200D ]*[\u0900-\u097F\u200C\u200D])?)/

export function Mixed({ text }: { text: string }) {
  const { lang } = useI18n()
  // with one capturing group the matches are the odd parts
  const parts = text.split(lang === 'hi' ? new RegExp(LATIN, 'g') : new RegExp(DEVANAGARI, 'g'))
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 ? (
      <span key={i} lang={lang === 'hi' ? 'en' : 'hi'}>
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}
