import { useCallback, useState } from 'react'
import { collections } from './collections'
import Slideshow from './Slideshow'
import './App.css'

function App() {
  const [open, setOpen] = useState<number | null>(null)

  const openCollection = (index: number) => {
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
              {collections.length} collections. Pick one to start its slideshow.
            </p>
          </div>
        </header>

        {collections.length === 0 ? (
          <p className="empty">
            No images yet. Add folders of images to <code>src/assets</code>.
          </p>
        ) : (
          <ul className="grid">
            {collections.map((c, i) => (
              <li key={c.id}>
                <button className="card" onClick={() => openCollection(i)}>
                  <span className={`mosaic mosaic-${Math.min(c.images.length, 3)}`}>
                    {c.images.slice(0, 3).map((src) => (
                      <img key={src} src={src} alt="" loading="lazy" />
                    ))}
                    <span className="play" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <path d="M8 5l11 7-11 7z" />
                      </svg>
                    </span>
                  </span>
                  <span className="card-text">
                    <span className="card-title">{c.title}</span>
                    <span className="card-count">
                      {c.images.length} {c.images.length === 1 ? 'image' : 'images'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {open !== null && <Slideshow collections={collections} start={open} onClose={close} />}
    </>
  )
}

export default App
