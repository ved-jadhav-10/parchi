import { Children, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { STACK_GAP, canStack, coverProgress, scaleAt, stackTop } from './stack'

/**
 * Each child sticks near the top of the window and the next one slides over it while it shrinks a little. Sticky
 * positioning does the work; scrolling only sets one transform per card. Off when a card does not fit the window, or
 * when less motion is asked for.
 */
export function StackedSections({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const items = Children.toArray(children)

  useEffect(() => {
    const el = root.current!
    const cards = [...el.children] as HTMLElement[]
    const face = (card: HTMLElement) => card.firstElementChild as HTMLElement
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let on = false
    let frame = 0

    const paint = () => {
      frame = 0
      if (!on) return
      cards.forEach((card, i) => {
        const next = cards[i + 1]
        if (!next) return
        const start = stackTop(i) + card.offsetHeight + STACK_GAP
        const covered = coverProgress(next.getBoundingClientRect().top, start, stackTop(i + 1))
        face(card).style.transform = covered === 0 ? '' : `scale(${scaleAt(i, cards.length, covered)})`
      })
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(paint)
    }
    const evaluate = () => {
      on = canStack(cards.map((c) => c.offsetHeight), window.innerHeight, reduce.matches)
      el.dataset.stack = on ? 'on' : 'off'
      if (!on) cards.forEach((c) => (face(c).style.transform = ''))
      schedule()
    }

    evaluate()
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', evaluate)
    reduce.addEventListener('change', evaluate)
    const resized = new ResizeObserver(evaluate)
    cards.forEach((c) => resized.observe(c))
    return () => {
      removeEventListener('scroll', schedule)
      removeEventListener('resize', evaluate)
      reduce.removeEventListener('change', evaluate)
      resized.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [items.length])

  return (
    <div className="home-stack" ref={root} data-stack="off">
      {items.map((child, i) => (
        <div className="home-stack__item" key={i} style={{ '--stack-top': `${stackTop(i)}px` } as CSSProperties}>
          {child}
        </div>
      ))}
    </div>
  )
}
