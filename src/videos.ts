export type Video = {
  id: string
  title: string
  src: string
  poster?: string
}

// Every video placed directly in src/assets becomes an entry. Add another
// file and it shows up automatically, ordered by file name.
const files = import.meta.glob<string>('./assets/*.{mp4,webm,mov,m4v}', {
  eager: true,
  import: 'default',
  query: '?url',
})

// An image with the same name as a video (1.jpg for 1.mp4) is its cover
const posterFiles = import.meta.glob<string>('./assets/*.{jpg,jpeg,png,webp}', {
  eager: true,
  import: 'default',
})

const baseName = (path: string) => path.split('/').pop()!.replace(/\.[^.]+$/, '')

const posters = new Map(Object.entries(posterFiles).map(([path, url]) => [baseName(path), url]))

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

// Display names, keyed by file name without the extension. A video that is
// not listed here gets a name worked out from its file name.
const titles: Record<string, string> = {
  '1': 'NCCC General',
  '2': 'Rise-NG Intro',
}

function toTitle(name: string) {
  if (titles[name]) return titles[name]
  if (/^\d+$/.test(name)) return `Video ${name}`
  return name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export const videos: Video[] = Object.entries(files)
  .sort(([a], [b]) => byName.compare(a, b))
  .map(([path, src]) => {
    const name = baseName(path)
    return { id: name, title: toTitle(name), src, poster: posters.get(name) }
  })
