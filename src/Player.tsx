import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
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
const IDLE_MS = 2500 // hide the controls after this long without input

type Props = {
  item: Item
  onClose: () => void
}

/** Full-screen player for one item: a looping video or a looping slideshow. */
export default function Player({ item, onClose }: Props) {
  const [idle, setIdle] = useState(false)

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

  return (
    <div
      className={`show${idle ? ' is-idle' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${item.title} player`}
    >
      {item.kind === 'video' ? (
        <VideoStage item={item} onClose={onClose} />
      ) : item.kind === 'slideshow' ? (
        <ImageStage title={item.title} images={item.images} onClose={onClose} />
      ) : (
        <ImageStage title={item.title} images={[item.src]} single onClose={onClose} />
      )}
    </div>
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

function VideoStage({ item, onClose }: { item: VideoItem; onClose: () => void }) {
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
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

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
            onClick={() => setPlaying((p) => !p)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          />
        </div>
      </div>

      <TopBar title={item.title} onClose={onClose}>
        Video, on repeat
      </TopBar>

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

type ImageStageProps = {
  title: string
  images: string[]
  single?: boolean // one picture on its own: fills the screen and stays put
  onClose: () => void
}

function ImageStage({ title, images, single = false, onClose }: ImageStageProps) {
  const count = images.length

  const [step, setStep] = useState<Step>({ seq: 0, index: 0, previous: null, dir: 1, fx: 0 })
  const [playing, setPlaying] = useState(true)
  const lastMove = useRef(0)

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
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev])

  // Warm the image cache
  useEffect(() => {
    for (const src of images) new Image().src = src
  }, [images])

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
          <div key={l.key} className={`slide ${l.role} fx-${fx.id}${single ? ' is-single' : ''}`}>
            <img className="slide-backdrop" src={images[l.index]} alt="" aria-hidden="true" />
            <img
              className="slide-photo"
              src={images[l.index]}
              alt={single ? title : `${title}, image ${l.index + 1} of ${count}`}
            />
          </div>
        ))}
      </div>

      <TopBar title={title} onClose={onClose}>
        {single ? (
          'Picture'
        ) : (
          <>
            {step.index + 1} / {count}
            <span className="show-fx" key={step.seq}>
              {fx.label}
            </span>
          </>
        )}
      </TopBar>

      {count > 1 && (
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

          <footer className="show-bar show-bottom show-bottom-centered">
            <button
              className="show-btn"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
            >
              <PlayIcon playing={playing} />
            </button>
            <div className="show-dots">
              {images.map((_, i) => (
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
