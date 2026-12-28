import { STACK_GAP, stackTop } from './stack'

export const SECTIONS = ['how', 'compare', 'shows'] as const

export const isSection = (id: string): boolean => (SECTIONS as readonly string[]).includes(id)

/**
 * Brings a section into view and moves focus to its heading. A card stuck in the stack reports where it is stuck, so
 * the browser would not move at all to a card that is covered; its place is worked out from the cards before it.
 */
export function landOn(id: string) {
  const section = document.getElementById(id)
  if (!section) return
  const card = section.closest<HTMLElement>('.home-stack__item')
  const stack = card?.parentElement
  if (card && stack?.dataset.stack === 'on') {
    const cards = [...stack.children] as HTMLElement[]
    const index = cards.indexOf(card)
    const before = cards.slice(0, index).reduce((sum, c) => sum + c.offsetHeight + STACK_GAP, 0)
    const within = section.getBoundingClientRect().top - card.getBoundingClientRect().top
    scrollTo({ top: stack.getBoundingClientRect().top + scrollY + before + within - stackTop(index) })
  } else section.scrollIntoView()
  section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
}
