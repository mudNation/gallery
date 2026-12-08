export type VideoItem = {
  kind: 'video'
  id: string
  title: string
  src: string
  poster?: string
}

export type SlideshowItem = {
  kind: 'slideshow'
  id: string
  title: string
  images: string[]
}

export type Item = VideoItem | SlideshowItem

// Display names, keyed by the video's file name (without the extension) or
// the slideshow's folder name. Anything not listed here gets a name worked
// out from its file or folder name.
const titles: Record<string, string> = {
  '1': 'NCCC General',
  '2': 'Rise-NG Intro',
}

// A video placed directly in src/assets is a video item.
const videoFiles = import.meta.glob<string>('./assets/*.{mp4,webm,mov,m4v}', {
  eager: true,
  import: 'default',
  query: '?url',
})

// An image next to a video with the same name (1.jpg for 1.mp4) is its cover.
const posterFiles = import.meta.glob<string>('./assets/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  import: 'default',
})

// A folder of images inside src/assets is a slideshow item.
const folderFiles = import.meta.glob<string>('./assets/*/*.{jpg,jpeg,png,webp,avif,gif}', {
  eager: true,
  import: 'default',
})

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

const baseName = (path: string) => path.split('/').pop()!.replace(/\.[^.]+$/, '')

function toTitle(name: string) {
  if (titles[name]) return titles[name]
  if (/^\d+$/.test(name)) return `Video ${name}`
  return name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

const posters = new Map(Object.entries(posterFiles).map(([path, url]) => [baseName(path), url]))

const videos: VideoItem[] = Object.entries(videoFiles)
  .sort(([a], [b]) => byName.compare(a, b))
  .map(([path, src]) => {
    const name = baseName(path)
    return { kind: 'video', id: name, title: toTitle(name), src, poster: posters.get(name) }
  })

const folders = new Map<string, { path: string; url: string }[]>()
for (const [path, url] of Object.entries(folderFiles)) {
  const folder = path.split('/')[2]
  if (!folders.has(folder)) folders.set(folder, [])
  folders.get(folder)!.push({ path, url })
}

const slideshows: SlideshowItem[] = [...folders.entries()]
  .sort(([a], [b]) => byName.compare(a, b))
  .map(([folder, files]) => ({
    kind: 'slideshow',
    id: folder,
    title: toTitle(folder),
    images: files.sort((a, b) => byName.compare(a.path, b.path)).map((f) => f.url),
  }))

// Videos first, then slideshows
export const items: Item[] = [...videos, ...slideshows]
