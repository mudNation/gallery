import { useCallback, useState } from 'react'
import { videos } from './videos'
import Slideshow from './Slideshow'
import './App.css'

function App() {
  // The player starts by itself on the first video when the site loads
  const [open, setOpen] = useState<number | null>(videos.length ? 0 : null)

  const openVideo = (index: number) => {
    setOpen(index)
    // Must be requested straight from the click. If the browser refuses,
    // the slideshow still covers the whole window.
    document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const close = useCallback(() => {
    setOpen(null)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }, [])

  return (
    <>
      <main className="page">
        <header className="page-head">
          <img className="logo" src="/nccc-logo.png" alt="NCCC" width="72" height="72" />
          <div>
            <h1>Galleries</h1>
            <p>
              {videos.length} {videos.length === 1 ? 'video' : 'videos'}. Pick one to play it
              full screen.
            </p>
          </div>
        </header>

        {videos.length === 0 ? (
          <p className="empty">
            No videos yet. Add video files to <code>src/assets</code>.
          </p>
        ) : (
          <ul className="grid">
            {videos.map((v, i) => (
              <li key={v.id}>
                <button className="card" onClick={() => openVideo(i)}>
                  <span className="cover">
                    {v.poster ? (
                      <img src={v.poster} alt="" />
                    ) : (
                      // No cover image: show a frame from a little way in
                      <video src={`${v.src}#t=3`} muted playsInline preload="metadata" />
                    )}
                    <span className="play" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <path d="M8 5l11 7-11 7z" />
                      </svg>
                    </span>
                  </span>
                  <span className="card-text">
                    <span className="card-title">{v.title}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {open !== null && <Slideshow videos={videos} start={open} onClose={close} />}
    </>
  )
}

export default App
