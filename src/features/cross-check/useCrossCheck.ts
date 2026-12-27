import { useEffect, useState } from 'react'
import { checkTogether } from './check'
import { loadCrossCheckData } from './load'
import type { CrossCheckData, CrossCheckResult } from './types'
import type { ListedItem } from './view'

export interface Checked {
  signature: string
  /** the items the result was made from; its indexes point into this */
  items: ListedItem[]
  /** null when the check could not run at all */
  outcome: { result: CrossCheckResult; data: CrossCheckData } | null
}

/** Runs the check again whenever the list changes. The loaders keep what they have fetched. */
export function useCrossCheck(entries: ListedItem[]) {
  const [checked, setChecked] = useState<Checked | null>(null)
  const [attempt, setAttempt] = useState(0)
  const ready = entries.filter((e) => e.item)
  const signature = JSON.stringify([attempt, ready.map((e) => [e.key, e.item])])

  useEffect(() => {
    let current = true
    const items = ready.map((e) => e.item!)
    if (!items.length) return
    loadCrossCheckData(items).then(
      (data) => current && setChecked({ signature, items: ready, outcome: { data, result: checkTogether(items, data) } }),
      () => current && setChecked({ signature, items: ready, outcome: null }),
    )
    return () => {
      current = false
    }
    // the signature stands for `ready`
  }, [signature])

  return {
    checked,
    pending: checked?.signature !== signature || ready.length !== entries.length,
    retry: () => setAttempt((n) => n + 1),
  }
}
