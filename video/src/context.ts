import { createContext, useContext } from 'react'
import layout from './layout.json'
import { STRINGS, type Lang } from './strings'

export type Box = { x: number; y: number; w: number; h: number }
type Key =
  | 'combo' | 'input' | 'list' | 'options' | 'slip' | 'head' | 'together' | 'findings' | 'advice' | 'items'
  | 'titles' | 'comp' | 'fx' | 'serious' | 'tools' | 'save' | 'dialog' | 'scanItems'
export type Shot = { pageH: number } & Record<Key, Box[]>

export const LangContext = createContext<Lang>('en')

/** The words and the captures for the language of this render. */
export const useFilm = () => {
  const lang = useContext(LangContext)
  return {
    lang,
    t: STRINGS[lang],
    shot: (name: string) => (layout as unknown as Record<Lang, Record<string, Shot>>)[lang][name],
  }
}
