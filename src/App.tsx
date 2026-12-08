import { useCallback, useState } from 'react'
import { items } from './items'
import type { Item } from './items'
import Player from './Player'
import './App.css'

// The open item is kept in the address (#name), so reloading the page, or
// opening a saved link, goes straight back into that video or slideshow.
function itemFromAddress(): Item | null {
  const id = decodeURIComponent(window.location.hash.slice(1))
  return items.find((i) => i.id === id) ?? null
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function App() {
  const [open, setOpen] = useState<Item | null>(itemFromAddress)

  const openItem = (item: Item) => {
    setOpen(item)
    window.history.replaceState(null, '', `#${encodeURIComponent(item.id)}`)
    // Must be requested straight from the click. If the browser refuses,
    // the player still covers the whole window.
    document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const close = useCallback(() => {
    setOpen(null)
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }, [])

  const videoCount = items.filter((i) => i.kind === 'video').length
  const slideshowCount = items.length - videoCount
  const summary = [
    videoCount > 0 && plural(videoCount, 'video'),
    slideshowCount > 0 && plural(slideshowCount, 'slideshow'),
  ]
    .filter(Boolean)
    .join(' and ')

  return (
    <>
      <main className="page">
        <header className="page-head">
          <img className="logo" src="/nccc-logo.png" alt="NCCC" width="72" height="72" />
          <div>
            <h1>Galleries</h1>
            {items.length > 0 && <p>{summary}. Pick one to play it full screen, on repeat.</p>}
          </div>
        </header>

        {items.length === 0 ? (
          <p className="empty">
            Nothing here yet. Add videos, or folders of images, to <code>src/assets</code>.
          </p>
        ) : (
          <ul className="grid">
            {items.map((item) => (
              <li key={`${item.kind}:${item.id}`}>
                <button className="card" onClick={() => openItem(item)}>
                  {item.kind === 'video' ? (
                    <span className="cover">
                      {item.poster ? (
                        <img src={item.poster} alt="" />
                      ) : (
                        // No cover image: show a frame from a little way in
                        <video src={`${item.src}#t=3`} muted playsInline preload="metadata" />
                      )}
                      <PlayBadge />
                    </span>
                  ) : (
                    <span className={`cover mosaic mosaic-${Math.min(item.images.length, 3)}`}>
                      {item.images.slice(0, 3).map((src) => (
                        <img key={src} src={src} alt="" loading="lazy" />
                      ))}
                      <PlayBadge />
                    </span>
                  )}
                  <span className="card-text">
                    <span className="card-title">{item.title}</span>
                    <span className="card-count">
                      {item.kind === 'video' ? 'Video' : plural(item.images.length, 'image')}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {open && <Player key={`${open.kind}:${open.id}`} item={open} onClose={close} />}
    </>
  )
}

function PlayBadge() {
  return (
    <span className="play" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d="M8 5l11 7-11 7z" />
      </svg>
    </span>
  )
}

export default App
