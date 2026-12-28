import { fill, useI18n, type Params } from '../../shared/i18n'
import { homeMessages, type HomeKey } from '../../shared/i18n/home'
import { Mixed } from '../../shared/ui/Mixed'

export function useHomeText() {
  const { lang } = useI18n()
  return (key: HomeKey, params?: Params) => fill(homeMessages[key][lang], params)
}

/** A home page sentence, with the runs in the other script marked with their language. */
export function T({ k, params }: { k: HomeKey; params?: Params }) {
  const h = useHomeText()
  // one element, so that a flex parent cannot swallow the spaces between the runs
  return (
    <span>
      <Mixed text={h(k, params)} />
    </span>
  )
}
