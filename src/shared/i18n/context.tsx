import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Lang } from '../types'
import { initialLang, saveLang } from './language'
import type { MessageKey } from './messages'
import { translate, type Params } from './translate'

interface I18n {
  lang: Lang
  setLang(lang: Lang): void
  t(key: MessageKey, params?: Params): string
}

const Context = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(initialLang)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang: (next) => {
        saveLang(next)
        set(next)
      },
      t: (key, params) => translate(lang, key, params),
    }),
    [lang],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useI18n(): I18n {
  const value = useContext(Context)
  if (!value) throw new Error('useI18n needs I18nProvider')
  return value
}
