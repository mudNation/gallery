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

export type ImageItem = {
  kind: 'image'
  id: string
  title: string
  src: string
}

export type Item = VideoItem | SlideshowItem | ImageItem

// Display names, keyed by the video's file name (without the extension) or
// the slideshow's folder name. Anything not listed here gets a name worked
// out from its file or folder name.
const titles: Record<string, string> = {
  '1': 'NCCC General',
  '2': 'Rise-NG Intro',

  // RISE Nigeria 2026 screen savers, one per page of the PDF, in page order
  'rise-01': 'Welcome remarks and agenda overview',
  'rise-02': 'Welcome by NCCC',
  'rise-03': 'Multi-stage Supply Chain Attack',
  'rise-04': 'AI Meets Digital Forensics',
  'rise-05': 'Behind the Peering Fabric',
  'rise-06': 'When Trust Becomes the Attack Surface',
  'rise-07': 'West African Financial Crime',
  'rise-08': 'Yahoo Boys & Sextortion',
  'rise-09': "Workshop 1: Following the Attacker's Trail",
  'rise-10': 'Workshop 2: Cyber Resilience for Critical Information Infrastructures',
  'rise-11': 'The Right Response, Real Impact',
  'rise-12': 'From Leawood to Lagos',
  'rise-13': 'Harvest Now, Decrypt Later',
  'rise-14':
    'Leveraging Call Detail Records to Identify Device Substitution and Recover Critical Digital Evidence in Investigation',
  'rise-15': 'Shadows in the Gateway',
  'rise-16': 'The Emerging Threat of Fintech App Cloning in Nigeria',
  'rise-17': 'Panel: Building Resilient Security Postures in Resource-Constrained Environments',
  'rise-18': 'Silencing the Noise, Keeping the Signal',
  'rise-19': 'When Authentication Passes but Trust Fails',
  'rise-20': 'Lightning Talks',
  'rise-21': 'Closing remarks',
  'rise-22': 'Workshop 3: Evidence Gathering with Hunchly, Lecture and Hands-on Lab',
  'rise-23': 'Workshop 4: Beyond the Screen',
  'rise-24': 'Workshop 5: Pig Butchering',
}

// A video placed directly in src/assets is a video item.
const videoFiles = import.meta.glob<string>('./assets/*.{mp4,webm,mov,m4v}', {
  eager: true,
  import: 'default',
  query: '?url',
})

// An image placed directly in src/assets is a single picture item, unless it
// has the same name as a video (1.jpg for 1.mp4), in which case it is that
// video's cover.
const imageFiles = import.meta.glob<string>('./assets/*.{jpg,jpeg,png,webp,avif}', {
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

const videoNames = new Set(Object.keys(videoFiles).map(baseName))

const posters = new Map<string, string>()
const pictures: ImageItem[] = []
for (const [path, src] of Object.entries(imageFiles).sort(([a], [b]) => byName.compare(a, b))) {
  const name = baseName(path)
  if (videoNames.has(name)) posters.set(name, src)
  else pictures.push({ kind: 'image', id: name, title: toTitle(name), src })
}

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

export const items: Item[] = [...videos, ...slideshows, ...pictures]
