import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react'
import { beforeUpdateReload } from '../../shared/offline'
import type { Reference } from '../composition'
import { toSaved } from './restore'
import type { Action, Entry } from './state'
import { dropCarried, eraseStored, keepCarried, KEY, parseSaved, readCarried, readStored, sameItems, serialise, writeStored, type SavedItem } from './storage'

/** 'elsewhere': another tab changed the saved list, so this one does not write over it. */
export type SaveStatus = 'off' | 'on' | 'elsewhere' | 'newer'
export type SaveProblem = 'saveFailed' | 'saveStale' | 'savedBroken' | 'savedPartial' | 'savedOffElsewhere'

export interface Opened {
  status: SaveStatus
  problem: SaveProblem | null
  items: SavedItem[]
  /** what this tab last saw in storage */
  text: string | null
}

/** Reads what was saved, once, before the first render. */
export function openSaved(): Opened {
  const saved = openStored()
  const carried = readCarried()
  if (!carried) return saved
  // the list as it was before the reload for a new version; if it differed from the saved one, it still does
  const status = carried.status === 'off' || saved.status === 'off' ? 'off' : carried.status === 'on' ? 'on' : 'elsewhere'
  return { ...saved, status, problem: null, items: carried.items }
}

function openStored(): Opened {
  const text = readStored()
  const none: Opened = { status: 'off', problem: null, items: [], text: null }
  if (text === null || text === undefined) return none
  const parsed = parseSaved(text)
  if (parsed.state === 'newer') return { ...none, status: 'newer', text }
  if (parsed.state === 'broken') return { ...none, problem: 'savedBroken', text }
  return { status: 'on', problem: parsed.dropped ? 'savedPartial' : null, items: parsed.items, text }
}

export function useSaving(opened: Opened, entries: Entry[], reference: Reference | null, dispatch: Dispatch<Action>) {
  const [status, setStatus] = useState(opened.status)
  const [problem, setProblem] = useState(opened.problem)
  const seen = useRef(opened.text)

  // once the list is in memory again
  useEffect(dropCarried, [])

  // what cannot be read is not worth keeping on a shared phone
  useEffect(() => {
    if (opened.problem === 'savedBroken' && eraseStored()) seen.current = null
  }, [opened])

  const ayurveda = reference?.ayurveda ?? null
  // until the recipes are here an Ayurvedic confirmation cannot be written down, so nothing is written yet
  const ready = !!reference || entries.every((e) => e.saved || !e.item?.ayurveda_id)
  const current = useCallback(() => serialise(entries.map((e) => toSaved(e, ayurveda))), [entries, ayurveda])

  /** True when another tab has changed what is saved; nothing may be written then. `mine` is this tab's list. */
  const changedElsewhere = useCallback((mine: string) => {
    const stored = readStored()
    if (stored === undefined || stored === seen.current) return false
    // the other tab holds the same things, so there is nothing to lose by carrying on
    if (stored !== null && (sameItems(stored, mine) || (seen.current !== null && sameItems(stored, seen.current)))) {
      seen.current = stored
      return false
    }
    if (stored === null) {
      seen.current = null
      setStatus('off')
      setProblem('savedOffElsewhere')
    } else setStatus('elsewhere')
    return true
  }, [])

  /** `stale`: an older copy stays saved if this fails, and the user has to be told so. */
  const write = useCallback((text: string, stale: boolean) => {
    if (!writeStored(text)) {
      setProblem(stale ? 'saveStale' : 'saveFailed')
      return false
    }
    seen.current = text
    setProblem(null)
    return true
  }, [])

  useEffect(() => beforeUpdateReload(() => !entries.length || keepCarried(status, current())), [status, entries.length, current])

  useEffect(() => {
    if (status !== 'on' || !ready) return
    const text = current()
    // back to what is saved, so the copy is no longer behind
    if (text === seen.current) setProblem((p) => (p === 'saveStale' ? null : p))
    else if (!changedElsewhere(text)) write(text, true)
  }, [status, ready, current, changedElsewhere, write])

  useEffect(() => {
    if (status === 'off') return
    const heard = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) changedElsewhere(current())
    }
    addEventListener('storage', heard)
    return () => removeEventListener('storage', heard)
  }, [status, changedElsewhere, current])

  const turnOn = () => {
    // another tab may have saved a list since this one opened
    seen.current = null
    const text = current()
    if (changedElsewhere(text)) return
    if (write(text, false)) setStatus('on')
  }

  /** Deletes what is saved, at once. */
  const turnOff = () => {
    if (!eraseStored()) return setProblem('saveFailed')
    seen.current = null
    setStatus('off')
    setProblem(null)
  }

  const showSaved = () => {
    const stored = readStored()
    const parsed = stored ? parseSaved(stored) : null
    if (parsed?.state !== 'ok') return turnOff()
    seen.current = stored!
    dispatch({ type: 'load', items: parsed.items })
    setStatus('on')
    setProblem(parsed.dropped ? 'savedPartial' : null)
  }

  const keepThis = () => {
    if (write(current(), true)) setStatus('on')
  }

  return { status, problem, turnOn, turnOff, showSaved, keepThis }
}
