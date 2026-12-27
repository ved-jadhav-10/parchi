import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { loadCompounds, loadIngredients } from '../../shared/data'
import { parseList } from '../identify'
import type { Reference } from '../composition'
import { getMatcher } from './client'
import { emptyList, itemFromChoice, listReducer, type Choice, type Entry } from './state'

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
    Promise.all([getMatcher().load(), loadIngredients(), loadCompounds()]).then(([, ingredients, compounds]) => {
      setReference({ ingredients: ingredients.ingredients, compounds })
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

  /** A suggestion or candidate the user picked: ask the matcher for the rest of what it knows about it. */
  const fromChoice = useCallback(
    (raw: string, choice: Choice) =>
      getMatcher()
        .identify(choice.name)
        .then((looked) => itemFromChoice(raw, choice, looked))
        .catch(() => itemFromChoice(raw, choice)),
    [],
  )

  const pick = useCallback(
    (choice: Choice) => void fromChoice(choice.name, choice).then((item) => dispatch({ type: 'addItem', item })),
    [fromChoice],
  )

  const choose = useCallback(
    (key: number, raw: string, choice: Choice) => void fromChoice(raw, choice).then((item) => dispatch({ type: 'choose', key, item })),
    [fromChoice],
  )

  return { state, dispatch, load, reference, retry: start, submit, pick, choose }
}
