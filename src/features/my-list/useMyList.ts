import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { loadAyurveda, loadCompounds, loadIngredients } from '../../shared/data'
import { startOffline } from '../../shared/offline'
import { parseList } from '../identify'
import type { Reference } from '../composition'
import { getMatcher } from './client'
import { restore } from './restore'
import { listReducer, picked, savedList, type Choice, type Entry } from './state'
import { openSaved, useSaving } from './useSaving'

export type LoadState = 'loading' | 'ready' | 'error'

export function useMyList() {
  const [stored] = useState(openSaved)
  const [state, dispatch] = useReducer(listReducer, stored.items, savedList)
  const [load, setLoad] = useState<LoadState>('loading')
  const [reference, setReference] = useState<Reference | null>(null)
  const entries = useRef<Entry[]>([])
  entries.current = state.entries
  const asked = useRef(new Set<number>())

  const fail = useCallback(() => setLoad('error'), [])

  const lookUp = useCallback(
    ({ key, raw, saved }: Entry) => {
      asked.current.add(key)
      const matcher = getMatcher()
      const found = saved
        ? loadAyurveda().catch(() => null).then((ayurveda) => restore(matcher, saved, ayurveda))
        : matcher.identify(raw).then((item) => ({ item }))
      found
        .then((result) => {
          // an entry taken off and brought back before this arrived is looked up again
          asked.current.delete(key)
          dispatch({ type: 'resolve', key, ...result })
        })
        .catch(() => {
          asked.current.delete(key)
          fail()
        })
    },
    [fail],
  )

  const start = useCallback(() => {
    setLoad('loading')
    const herbal = loadAyurveda().catch(() => null)
    Promise.all([getMatcher().load(), loadIngredients(), loadCompounds(), herbal]).then(([matcher, ingredients, compounds, ayurveda]) => {
      setReference({ ingredients: ingredients.ingredients, compounds, ayurveda: matcher.ayurveda ? ayurveda : null })
      setLoad('ready')
      startOffline()
      for (const e of entries.current) if (!e.item && !asked.current.has(e.key)) lookUp(e)
    }, fail)
  }, [fail, lookUp])

  useEffect(start, [start])

  // Queue work at once; the worker answers when the index is built.
  useEffect(() => {
    for (const e of state.entries) if (!e.item && !asked.current.has(e.key) && load !== 'error') lookUp(e)
  }, [state.entries, load, lookUp])

  const submit = useCallback((text: string) => {
    const raws = parseList(text)
    if (raws.length) dispatch({ type: 'add', raws })
  }, [])

  const pick = useCallback(
    (choice: Choice) =>
      void getMatcher()
        .pick(choice.name, choice)
        .then((item) => dispatch({ type: 'addItem', item: picked(item) }))
        // without the matcher, queue the name and let the retry identify it
        .catch(() => {
          dispatch({ type: 'add', raws: [choice.name] })
          fail()
        }),
    [fail],
  )

  const choose = useCallback(
    (key: number, raw: string, choice: Choice) =>
      void getMatcher()
        .pick(raw, choice)
        .then((item) => dispatch({ type: 'choose', key, item: picked(item) }))
        .catch(fail),
    [fail],
  )

  const saving = useSaving(stored, state.entries, reference, dispatch)

  return { state, dispatch, load, reference, retry: start, submit, pick, choose, saving }
}
