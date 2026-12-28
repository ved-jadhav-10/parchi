import { useEffect, useState } from 'react'
import { cancelRender, continueRender, delayRender, staticFile } from 'remotion'

const faces = () => [
  new FontFace('Plus Jakarta Sans', `url(${staticFile('fonts/pjs.woff2')}) format('woff2')`, { weight: '200 800' }),
  ...['500', '600', '700'].map(
    (weight) =>
      new FontFace('Noto Sans Devanagari', `url(${staticFile(`fonts/noto-sans-devanagari-devanagari-${weight}-normal.woff2`)}) format('woff2')`, {
        weight,
        unicodeRange: 'U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF',
      }),
  ),
]

/** Loads the app's two fonts (bundled files) before the first frame renders. */
export const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'))
  useEffect(() => {
    Promise.all(faces().map((face) => face.load()))
      .then((loaded) => {
        loaded.forEach((f) => document.fonts.add(f))
        continueRender(handle)
      })
      .catch((e) => cancelRender(e))
  }, [handle])
}
