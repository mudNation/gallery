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

  // The arrows inside the player move to the neighbouring item
  const navigate = useCallback((item: Item) => {
    setOpen(item)
    window.history.replaceState(null, '', `#${encodeURIComponent(item.id)}`)
  }, [])

  const close = useCallback(() => {
    setOpen(null)
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }, [])

  const groups = [
    { heading: 'Videos', word: 'video', list: items.filter((i) => i.kind === 'video') },
    { heading: 'Slideshows', word: 'slideshow', list: items.filter((i) => i.kind === 'slideshow') },
    { heading: 'Pictures', word: 'picture', list: items.filter((i) => i.kind === 'image') },
  ].filter((g) => g.list.length > 0)

  const summary = groups.map((g) => plural(g.list.length, g.word)).join(', ')

  return (
    <>
      <main className="page">
        <header className="page-head">
          <img className="logo" src="/nccc-logo.png" alt="NCCC" width="72" height="72" />
          <div>
            <h1>Galleries</h1>
            {items.length > 0 && <p>{summary}. Pick one to show it full screen.</p>}
          </div>
        </header>

        {items.length === 0 ? (
          <p className="empty">
            Nothing here yet. Add videos, pictures, or folders of images to <code>src/assets</code>.
          </p>
        ) : (
          groups.map((group) => (
            <section key={group.heading} className="group">
              <h2>{group.heading}</h2>
              <ul className="grid">
                {group.list.map((item) => (
                  <li key={`${item.kind}:${item.id}`}>
                    <button className="card" onClick={() => openItem(item)}>
                      <Cover item={item} />
                      <span className="card-text">
                        <span className="card-title">{item.title}</span>
                        {item.kind === 'slideshow' && (
                          <span className="card-count">{plural(item.images.length, 'image')}</span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      {open && (
        <Player
          item={open}
          siblings={items.filter((i) => i.kind === open.kind)}
          onNavigate={navigate}
          onClose={close}
        />
      )}
    </>
  )
}

function Cover({ item }: { item: Item }) {
  if (item.kind === 'slideshow') {
    return (
      <span className={`cover mosaic mosaic-${Math.min(item.images.length, 3)}`}>
        {item.images.slice(0, 3).map((src) => (
          <img key={src} src={src} alt="" loading="lazy" />
        ))}
        <PlayBadge />
      </span>
    )
  }
  if (item.kind === 'image') {
    return (
      <span className="cover">
        <img src={item.src} alt="" loading="lazy" />
      </span>
    )
  }
  return (
    <span className="cover">
      {item.poster ? (
        <img src={item.poster} alt="" />
      ) : (
        // No cover image: show a frame from a little way in
        <video src={`${item.src}#t=3`} muted playsInline preload="metadata" />
      )}
      <PlayBadge />
    </span>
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
