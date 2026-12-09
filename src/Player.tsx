import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import type { Item, VideoItem } from './items'
import './Player.css'

const TRANSITIONS = [
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'push', label: 'Push' },
  { id: 'iris', label: 'Iris' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'cube', label: 'Cube' },
] as const

const SLIDE_MS = 5000 // time each image stays up while playing
const LOCK_MS = 1000 // ignore input while a transition is still running
const HIDE_MS = 4000 // controls hide again this long after the last click

type Props = {
  item: Item
  /** The items of the same kind, in gallery order: what the arrows step through. */
  siblings: Item[]
  onNavigate: (item: Item) => void
  onClose: () => void
}

/** Full-screen player for one item: a looping video, a looping slideshow or a picture. */
export default function Player({ item, siblings, onNavigate, onClose }: Props) {
  // The controls stay hidden until the screen is clicked
  const [controls, setControls] = useState(false)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const hideLater = useCallback(() => {
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setControls(false), HIDE_MS)
  }, [])

  useEffect(() => () => clearTimeout(hideTimer.current), [])

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    // Using a control keeps them up; clicking the picture or video itself
    // shows them, or hides them again if they are already showing.
    if ((e.target as HTMLElement).closest('button, input')) {
      hideLater()
    } else if (controls) {
      clearTimeout(hideTimer.current)
      setControls(false)
    } else {
      setControls(true)
      hideLater()
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Leaving browser fullscreen (e.g. with Esc) closes the player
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

  return (
    <div
      className={`show${controls ? '' : ' is-idle'}`}
      onClick={onClick}
      onInput={hideLater}
      role="dialog"
      aria-modal="true"
      aria-label={`${item.title} player`}
    >
      {item.kind === 'video' ? (
        <VideoStage
          key={item.id}
          item={item}
          onStep={(dir) => onNavigate(neighbour(siblings, item, dir))}
          canStep={siblings.length > 1}
          onClose={onClose}
        />
      ) : item.kind === 'slideshow' ? (
        <ImageStage
          key={item.id}
          slides={item.images.map((src) => ({ src, title: item.title }))}
          start={0}
          onClose={onClose}
        />
      ) : (
        // Pictures share one stage, so the arrows move between them with the
        // animated transitions instead of reopening the player.
        <ImageStage
          slides={pictureSlides(siblings)}
          start={Math.max(0, siblings.indexOf(item))}
          pictures
          onShow={(index) => onNavigate(siblings[index])}
          onClose={onClose}
        />
      )}
    </div>
  )
}

function neighbour(list: Item[], item: Item, dir: 1 | -1) {
  const at = list.indexOf(item)
  return list[(at + dir + list.length) % list.length]
}

function pictureSlides(list: Item[]) {
  return list.flatMap((i) => (i.kind === 'image' ? [{ src: i.src, title: i.title }] : []))
}

function Arrows({ onPrev, onNext, what }: { onPrev: () => void; onNext: () => void; what: string }) {
  return (
    <>
      <button className="show-btn show-arrow show-prev" onClick={onPrev} aria-label={`Previous ${what}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <button className="show-btn show-arrow show-next" onClick={onNext} aria-label={`Next ${what}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </>
  )
}

function TopBar({ title, onClose, children }: { title: string; onClose: () => void; children?: ReactNode }) {
  return (
    <header className="show-bar show-top">
      <div>
        <h2>{title}</h2>
        {children && <p>{children}</p>}
      </div>
      <button className="show-btn" onClick={onClose} aria-label="Close player">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </header>
  )
}

function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {playing ? <path d="M9 5v14M15 5v14" /> : <path d="M8 5l11 7-11 7z" />}
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Video: plays the one video on repeat                                */
/* ------------------------------------------------------------------ */

function clock(seconds: number) {
  if (!Number.isFinite(seconds)) return '0:00'
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

type VideoStageProps = {
  item: VideoItem
  canStep: boolean // false when this is the only video
  onStep: (dir: 1 | -1) => void
  onClose: () => void
}

function VideoStage({ item, canStep, onStep, onClose }: VideoStageProps) {
  const [playing, setPlaying] = useState(true)
  // Starts silent; the sound button (or the M key) turns it on
  const [muted, setMuted] = useState(true)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  // Drive the video from the play/pause state
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (!playing) {
      v.pause()
      return
    }
    v.play().catch(() => {})
  }, [playing])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'm') setMuted((m) => !m)
      else if (e.key === 'ArrowRight' && canStep) onStep(1)
      else if (e.key === 'ArrowLeft' && canStep) onStep(-1)
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canStep, onStep])

  const seek = (to: number) => {
    const v = videoRef.current
    if (!v) return
    v.currentTime = to
    setTime(to)
  }

  return (
    <>
      <div className="show-stage">
        <div className="slide in fx-dissolve">
          <video
            ref={videoRef}
            className="slide-video"
            src={item.src}
            poster={item.poster}
            muted={muted}
            loop
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          />
        </div>
      </div>

      <TopBar title={item.title} onClose={onClose}>
        Video, on repeat
      </TopBar>

      {canStep && <Arrows onPrev={() => onStep(-1)} onNext={() => onStep(1)} what="video" />}

      <footer className="show-bar show-bottom">
        <button
          className="show-btn"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          <PlayIcon playing={playing} />
        </button>
        <span className="show-time">{clock(time)}</span>
        <input
          className="show-seek"
          type="range"
          min={0}
          max={duration || 0}
          step="any"
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Seek"
          style={{ '--played': duration ? `${(time / duration) * 100}%` : '0%' } as CSSProperties}
        />
        <span className="show-time">{clock(duration)}</span>
        <button
          className="show-btn"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Turn sound on' : 'Mute'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9z" />
            {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.5a5 5 0 010 7" />}
          </svg>
        </button>
      </footer>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Slideshow: cycles one folder of images on repeat                    */
/* ------------------------------------------------------------------ */

type Step = {
  seq: number
  index: number
  previous: number | null
  dir: 1 | -1
  fx: number
}

type Slide = { src: string; title: string }

type ImageStageProps = {
  slides: Slide[]
  start: number
  /**
   * Pictures mode: each slide is its own item. It fills the screen and stays
   * up until an arrow is pressed, instead of advancing on a timer.
   */
  pictures?: boolean
  onShow?: (index: number) => void
  onClose: () => void
}

function ImageStage({ slides, start, pictures = false, onShow, onClose }: ImageStageProps) {
  const count = slides.length

  const [step, setStep] = useState<Step>({ seq: 0, index: start, previous: null, dir: 1, fx: 0 })
  const [playing, setPlaying] = useState(!pictures)
  const lastMove = useRef(0)
  const { title } = slides[step.index]

  const goTo = useCallback(
    (pick: (from: number) => number, dir: 1 | -1) => {
      const now = Date.now()
      if (count < 2 || now - lastMove.current < LOCK_MS) return
      lastMove.current = now
      setStep((s) => {
        // Wraps round, so the last image is followed by the first again
        const to = ((pick(s.index) % count) + count) % count
        if (to === s.index) return s
        return {
          seq: s.seq + 1,
          index: to,
          previous: s.index,
          dir,
          fx: (s.fx + 1) % TRANSITIONS.length,
        }
      })
    },
    [count],
  )

  const next = useCallback(() => goTo((i) => i + 1, 1), [goTo])
  const prev = useCallback(() => goTo((i) => i - 1, -1), [goTo])

  // Autoplay
  useEffect(() => {
    if (!playing || count < 2) return
    const t = setTimeout(next, SLIDE_MS)
    return () => clearTimeout(t)
  }, [playing, count, next, step.seq])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === ' ' && !pictures) {
        e.preventDefault()
        setPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, pictures])

  // Warm the image cache for the slides either side of this one
  useEffect(() => {
    for (const d of [1, -1]) new Image().src = slides[(step.index + d + count) % count].src
  }, [slides, step.index, count])

  // Tell the page which slide is up, so the address follows it
  const shown = useRef(start)
  useEffect(() => {
    if (shown.current === step.index) return
    shown.current = step.index
    onShow?.(step.index)
  }, [step.index, onShow])

  const fx = TRANSITIONS[step.fx]

  // The outgoing and incoming slides share keys across steps, so the slide
  // that just animated in is the same element that animates out next.
  const layers = [
    ...(step.previous === null
      ? []
      : [{ key: step.seq - 1, index: step.previous, role: 'out' }]),
    { key: step.seq, index: step.index, role: 'in' },
  ]

  return (
    <>
      <div className="show-stage" style={{ '--dir': step.dir } as CSSProperties}>
        {layers.map((l) => (
          <div key={l.key} className={`slide ${l.role} fx-${fx.id}${pictures ? ' is-single' : ''}`}>
            <img className="slide-backdrop" src={slides[l.index].src} alt="" aria-hidden="true" />
            <img
              className="slide-photo"
              src={slides[l.index].src}
              alt={pictures ? slides[l.index].title : `${title}, image ${l.index + 1} of ${count}`}
            />
          </div>
        ))}
      </div>

      <TopBar title={title} onClose={onClose}>
        {step.index + 1} / {count}
        {count > 1 && (
          <span className="show-fx" key={step.seq}>
            {fx.label}
          </span>
        )}
      </TopBar>

      {count > 1 && <Arrows onPrev={prev} onNext={next} what={pictures ? 'picture' : 'image'} />}

      {count > 1 && !pictures && (
        <>
          <footer className="show-bar show-bottom show-bottom-centered">
            <button
              className="show-btn"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
            >
              <PlayIcon playing={playing} />
            </button>
            <div className="show-dots">
              {slides.map((_, i) => (
                <button
                  key={i}
                  className={`show-dot${i === step.index ? ' is-current' : ''}`}
                  onClick={() => goTo(() => i, i > step.index ? 1 : -1)}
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
    </>
  )
}
