import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { loadAyurveda, loadCompounds, loadIngredients } from '../../shared/data'
import { parseList } from '../identify'
import type { Reference } from '../composition'
import { getMatcher } from './client'
import { emptyList, listReducer, picked, type Choice, type Entry } from './state'

export type LoadState = 'loading' | 'ready' | 'error'

export function useMyList() {
  const [state, dispatch] = useReducer(listReducer, emptyList)
  const [load, setLoad] = useState<LoadState>('loading')
  const [reference, setReference] = useState<Reference | null>(null)
  const entries = useRef<Entry[]>([])
  entries.current = state.entries
  const asked = useRef(new Set<number>())

  const fail = useCallback(() => setLoad('error'), [])

  const lookUp = useCallback(
    ({ key, raw }: Entry) => {
      asked.current.add(key)
      getMatcher()
        .identify(raw)
        .then((item) => dispatch({ type: 'resolve', key, item }))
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

  return { state, dispatch, load, reference, retry: start, submit, pick, choose }
}
