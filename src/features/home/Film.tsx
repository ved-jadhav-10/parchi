/**
 * The product film: silent, with its words in the picture. Where the hero is side by side it lies over the hero and fades
 * in once it plays; where the hero is stacked it has a box of its own under the buttons, with its poster until played.
 * It starts by itself once, muted, a few seconds after the page has loaded, and never for someone who asks for less
 * motion or is saving data. Nothing of it is fetched before it plays, and it is not kept for offline use.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useI18n } from '../../shared/i18n'
import { PauseIcon, PlayIcon } from './icons'
import { T, useHomeText } from './text'

declare const __FILM_HASHES__: Record<string, string> | undefined

/** Named by its content, so a film that is replaced is fetched again. */
function address(file: string) {
  const version = typeof __FILM_HASHES__ === 'undefined' ? undefined : __FILM_HASHES__[file]
  return `/film/${file}${version ? `?v=${version}` : ''}`
}

const AFTER_LOAD_MS = 4000
/** The same width the hero stacks at, in home.css. */
const STACKED = '(max-width: 62em)'

/** Whether it has played through, or been paused, since the app was opened: then it does not start by itself again. */
let seen = false

type Connection = { saveData?: boolean; effectiveType?: string }

function mayStartByItself() {
  const { connection } = navigator as Navigator & { connection?: Connection }
  if (connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')) return false
  return !matchMedia('(prefers-reduced-motion: reduce)').matches
}

const onWidth = (changed: () => void) => {
  const query = matchMedia(STACKED)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

const onConnection = (changed: () => void) => {
  addEventListener('online', changed)
  addEventListener('offline', changed)
  return () => {
    removeEventListener('online', changed)
    removeEventListener('offline', changed)
  }
}

/** The film's button and its screen, for the hero to place. */
export function useFilm() {
  const { lang } = useI18n()
  const h = useHomeText()
  const stacked = useSyncExternalStore(onWidth, () => matchMedia(STACKED).matches)
  const online = useSyncExternalStore(onConnection, () => navigator.onLine)
  const screen = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  /** on: to be playing whenever it can be seen. */
  const intent = useRef<'idle' | 'on' | 'held' | 'done'>('idle')
  const visible = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [shown, setShown] = useState(false)
  const [failed, setFailed] = useState(false)

  const play = () =>
    video.current?.play().catch((e: DOMException) => {
      // the browser will not start it unasked: the button stays
      if (e.name === 'NotAllowedError') intent.current = 'idle'
    })

  const sync = () => {
    if (intent.current !== 'on') return
    if (visible.current && !document.hidden) void play()
    else video.current?.pause()
  }

  useEffect(() => {
    const seenNow = new IntersectionObserver(
      ([entry]) => {
        visible.current = entry.intersectionRatio >= 0.33
        sync()
      },
      { threshold: 0.33 },
    )
    seenNow.observe(screen.current!)
    let timer = 0
    const wait = () => {
      timer = window.setTimeout(() => {
        if (seen || intent.current !== 'idle' || !navigator.onLine || !mayStartByItself()) return
        intent.current = 'on'
        sync()
      }, AFTER_LOAD_MS)
    }
    if (document.readyState === 'complete') wait()
    else addEventListener('load', wait)
    const retry = () => setFailed(false)
    document.addEventListener('visibilitychange', sync)
    addEventListener('online', retry)
    return () => {
      seenNow.disconnect()
      clearTimeout(timer)
      removeEventListener('load', wait)
      document.removeEventListener('visibilitychange', sync)
      removeEventListener('online', retry)
    }
    // `sync` reads only refs
  }, [])

  // the other language has a film of its own, which starts from the beginning
  useEffect(() => {
    setPlaying(false)
    if (intent.current === 'on') sync()
    else setShown(false)
  }, [lang])

  const toggle = () => {
    if (playing) {
      intent.current = 'held'
      seen = true
      video.current?.pause()
      return
    }
    intent.current = 'on'
    if (!visible.current) screen.current?.scrollIntoView({ block: 'nearest' })
    void play()
  }

  const gone = failed || (!online && !playing && !shown)

  return {
    stacked,
    control: !gone && (
      <button key="film" type="button" className="home-btn home-btn--tint home-film-btn" onClick={toggle} aria-describedby="home-film-about">
        {playing ? <PauseIcon /> : <PlayIcon />}
        {h(playing ? 'filmPause' : 'filmPlay')}
      </button>
    ),
    screen: (
      <>
        <div ref={screen} className="home-film" data-shown={shown} hidden={gone}>
          {!failed && (
            <video
              key={lang}
              ref={video}
              src={address(`parchi-${lang}.mp4`)}
              poster={stacked ? address(`poster-${lang}.jpg`) : undefined}
              muted
              playsInline
              preload="none"
              disablePictureInPicture
              aria-describedby="home-film-about"
              onPlay={() => setPlaying(true)}
              onPlaying={() => setShown(true)}
              onPause={() => setPlaying(false)}
              onEnded={(e) => {
                intent.current = 'done'
                seen = true
                setShown(false)
                // the film ends on bare indigo: a box of its own goes back to the poster
                if (stacked) e.currentTarget.load()
              }}
              onError={() => {
                intent.current = 'idle'
                setPlaying(false)
                setShown(false)
                setFailed(true)
              }}
            />
          )}
        </div>
        {!gone && (
          <p id="home-film-about" className="visually-hidden">
            <T k="filmAbout" />
          </p>
        )}
      </>
    ),
  }
}
