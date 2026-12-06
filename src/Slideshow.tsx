import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Collection } from './collections'
import './Slideshow.css'

const TRANSITIONS = [
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'push', label: 'Push' },
  { id: 'iris', label: 'Iris' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'cube', label: 'Cube' },
] as const

const SLIDE_MS = 5000 // time each image stays up while playing
const LOCK_MS = 1000 // ignore input while a transition is still running
const IDLE_MS = 2500 // hide the controls after this long without input

type Position = { col: number; index: number }

type Step = Position & {
  seq: number
  previous: Position | null
  dir: 1 | -1
  fx: number
}

type Props = {
  collections: Collection[]
  start: number // which collection to open on
  onClose: () => void
}

export default function Slideshow({ collections, start, onClose }: Props) {
  const [step, setStep] = useState<Step>({
    seq: 0,
    col: start,
    index: 0,
    previous: null,
    dir: 1,
    fx: 0,
  })
  const [playing, setPlaying] = useState(true)
  const [idle, setIdle] = useState(false)
  const lastMove = useRef(0)

  const { images, title } = collections[step.col]
  const count = images.length
  const total = collections.reduce((n, c) => n + c.images.length, 0)
  const upNext = collections[(step.col + 1) % collections.length]

  const move = useCallback(
    (pick: (from: Position) => Position, dir: 1 | -1) => {
      const now = Date.now()
      if (now - lastMove.current < LOCK_MS) return
      lastMove.current = now
      setStep((s) => {
        const to = pick(s)
        if (to.col === s.col && to.index === s.index) return s
        return {
          seq: s.seq + 1,
          col: to.col,
          index: to.index,
          previous: { col: s.col, index: s.index },
          dir,
          fx: (s.fx + 1) % TRANSITIONS.length,
        }
      })
    },
    [],
  )

  // Past the last image of a collection, carry on into the next collection
  // (and from the last collection back round to the first).
  const next = useCallback(
    () =>
      move((s) => {
        if (s.index + 1 < collections[s.col].images.length) {
          return { col: s.col, index: s.index + 1 }
        }
        return { col: (s.col + 1) % collections.length, index: 0 }
      }, 1),
    [move, collections],
  )

  const prev = useCallback(
    () =>
      move((s) => {
        if (s.index > 0) return { col: s.col, index: s.index - 1 }
        const col = (s.col - 1 + collections.length) % collections.length
        return { col, index: collections[col].images.length - 1 }
      }, -1),
    [move, collections],
  )

  // Autoplay
  useEffect(() => {
    if (!playing || total < 2) return
    const t = setTimeout(next, SLIDE_MS)
    return () => clearTimeout(t)
  }, [playing, total, next, step.seq])

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') onClose()
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, onClose])

  // Leaving browser fullscreen (e.g. with Esc) closes the slideshow
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) onClose()
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [onClose])

  // Lock page scroll while open
  useEffect(() => {
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = before
    }
  }, [])

  // Warm the image cache for this collection and the start of the next
  useEffect(() => {
    for (const src of [...images, upNext.images[0]]) new Image().src = src
  }, [images, upNext])

  // Fade the controls out when the pointer rests
  useEffect(() => {
    let t = setTimeout(() => setIdle(true), IDLE_MS)
    const wake = () => {
      setIdle(false)
      clearTimeout(t)
      t = setTimeout(() => setIdle(true), IDLE_MS)
    }
    window.addEventListener('pointermove', wake)
    window.addEventListener('pointerdown', wake)
    window.addEventListener('keydown', wake)
    return () => {
      clearTimeout(t)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [])

  const fx = TRANSITIONS[step.fx]

  // The outgoing and incoming slides share keys across steps, so the slide
  // that just animated in is the same element that animates out next.
  const layers = [
    ...(step.previous === null
      ? []
      : [{ key: step.seq - 1, at: step.previous, role: 'out' }]),
    { key: step.seq, at: { col: step.col, index: step.index }, role: 'in' },
  ].map((l) => {
    const c = collections[l.at.col]
    return {
      key: l.key,
      role: l.role,
      src: c.images[l.at.index],
      alt: `${c.title}, image ${l.at.index + 1} of ${c.images.length}`,
    }
  })

  return (
    <div
      className={`show${idle ? ' is-idle' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} slideshow`}
    >
      <div className="show-stage" style={{ '--dir': step.dir } as CSSProperties}>
        {layers.map((l) => (
          <div key={l.key} className={`slide ${l.role} fx-${fx.id}`}>
            <img className="slide-backdrop" src={l.src} alt="" aria-hidden="true" />
            <img className="slide-photo" src={l.src} alt={l.alt} />
          </div>
        ))}
      </div>

      {/* Names the collection on opening and each time the folder changes */}
      <div className="show-announce" key={step.col} aria-hidden="true">
        <span>
          Collection {step.col + 1} of {collections.length}
        </span>
        <strong>{title}</strong>
      </div>

      <header className="show-bar show-top">
        <div>
          <h2>{title}</h2>
          <p>
            {step.index + 1} / {count}
            <span className="show-fx" key={step.seq}>
              {fx.label}
            </span>
          </p>
        </div>
        <button className="show-btn" onClick={onClose} aria-label="Close slideshow">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      {total > 1 && (
        <>
          <button className="show-btn show-arrow show-prev" onClick={prev} aria-label="Previous image">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button className="show-btn show-arrow show-next" onClick={next} aria-label="Next image">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>

          <footer className="show-bar show-bottom">
            <button
              className="show-btn"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {playing ? <path d="M9 5v14M15 5v14" /> : <path d="M8 5l11 7-11 7z" />}
              </svg>
            </button>
            <div className="show-dots">
              {images.map((_, i) => (
                <button
                  key={i}
                  className={`show-dot${i === step.index ? ' is-current' : ''}`}
                  onClick={() => move((s) => ({ col: s.col, index: i }), i > step.index ? 1 : -1)}
                  aria-label={`Go to image ${i + 1}`}
                  aria-current={i === step.index}
                >
                  {i === step.index && (
                    <span
                      key={step.seq}
                      className={playing ? 'is-running' : ''}
                      style={{ animationDuration: `${SLIDE_MS}ms` }}
                    />
                  )}
                </button>
              ))}
            </div>
          </footer>
        </>
      )}
    </div>
  )
}
