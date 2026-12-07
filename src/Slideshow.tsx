import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Video } from './videos'
import './Slideshow.css'

const TRANSITIONS = [
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'push', label: 'Push' },
  { id: 'iris', label: 'Iris' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'cube', label: 'Cube' },
] as const

const LOCK_MS = 1000 // ignore input while a transition is still running
const IDLE_MS = 2500 // hide the controls after this long without input

type Step = {
  seq: number
  index: number
  previous: number | null
  dir: 1 | -1
  fx: number
}

type Props = {
  videos: Video[]
  start: number // which video to open on
  onClose: () => void
}

function clock(seconds: number) {
  if (!Number.isFinite(seconds)) return '0:00'
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Slideshow({ videos, start, onClose }: Props) {
  const [step, setStep] = useState<Step>({
    seq: 0,
    index: start,
    previous: null,
    dir: 1,
    fx: 0,
  })
  const [playing, setPlaying] = useState(true)
  const [muted, setMuted] = useState(false)
  // True when the browser refused to start with sound and we fell back to mute
  const [soundBlocked, setSoundBlocked] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [idle, setIdle] = useState(false)
  const lastMove = useRef(0)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const count = videos.length
  const { title } = videos[step.index]

  const move = useCallback(
    (dir: 1 | -1) => {
      const now = Date.now()
      if (now - lastMove.current < LOCK_MS) return
      if (count < 2) {
        // Only one video: start it again
        const v = videoRef.current
        if (v) {
          v.currentTime = 0
          v.play().catch(() => {})
        }
        return
      }
      lastMove.current = now
      setTime(0)
      setDuration(0)
      setPlaying(true)
      setStep((s) => ({
        seq: s.seq + 1,
        index: (s.index + dir + count) % count,
        previous: s.index,
        dir,
        fx: (s.fx + 1) % TRANSITIONS.length,
      }))
    },
    [count],
  )

  const next = useCallback(() => move(1), [move])
  const prev = useCallback(() => move(-1), [move])

  // Drive the current video from the play/pause state
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (!playing) {
      v.pause()
      return
    }
    // Browsers refuse to start a video with sound until the visitor has
    // interacted with the page, so in that case start muted instead.
    v.play().catch(() => {
      setMuted(true)
      setSoundBlocked(true)
    })
  }, [playing, muted, step.seq])

  // After a muted auto-start, the first click or key press turns the sound
  // on and goes full screen (both need a visitor action to be allowed).
  useEffect(() => {
    if (!soundBlocked) return
    const unlock = (e: Event) => {
      e.stopPropagation()
      setMuted(false)
      setSoundBlocked(false)
      document.documentElement.requestFullscreen?.().catch(() => {})
    }
    window.addEventListener('click', unlock, true)
    window.addEventListener('keydown', unlock, true)
    return () => {
      window.removeEventListener('click', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
  }, [soundBlocked])

  const seek = (to: number) => {
    const v = videoRef.current
    if (!v) return
    v.currentTime = to
    setTime(to)
  }

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') onClose()
      else if (e.key === 'm') setMuted((m) => !m)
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
      : [{ key: step.seq - 1, index: step.previous, role: 'out' }]),
    { key: step.seq, index: step.index, role: 'in' },
  ]

  return (
    <div
      className={`show${idle && playing ? ' is-idle' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} player`}
    >
      <div className="show-stage" style={{ '--dir': step.dir } as CSSProperties}>
        {layers.map((l) => (
          <div key={l.key} className={`slide ${l.role} fx-${fx.id}`}>
            {l.role === 'in' ? (
              <video
                ref={videoRef}
                className="slide-video"
                src={videos[l.index].src}
                poster={videos[l.index].poster}
                muted={muted}
                playsInline
                preload="auto"
                onClick={() => setPlaying((p) => !p)}
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                onEnded={next}
              />
            ) : (
              // The outgoing video freezes on its last frame while it leaves
              <video
                ref={(el) => {
                  el?.pause()
                }}
                className="slide-video"
                src={videos[l.index].src}
                muted
                playsInline
              />
            )}
          </div>
        ))}
      </div>

      {soundBlocked && <p className="show-hint">Click anywhere for sound and full screen</p>}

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
        <button className="show-btn" onClick={onClose} aria-label="Close player">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      {count > 1 && (
        <>
          <button className="show-btn show-arrow show-prev" onClick={prev} aria-label="Previous video">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button className="show-btn show-arrow show-next" onClick={next} aria-label="Next video">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </>
      )}

      <footer className="show-bar show-bottom">
        <button
          className="show-btn"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {playing ? <path d="M9 5v14M15 5v14" /> : <path d="M8 5l11 7-11 7z" />}
          </svg>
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
    </div>
  )
}
