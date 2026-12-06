export type Collection = {
  id: string
  title: string
  images: string[]
}

// Every sub-folder of src/assets becomes a collection. Add a folder or drop
// more images into one and it shows up automatically.
const files = import.meta.glob<string>(
  './assets/*/*.{jpg,jpeg,png,webp,avif,gif,JPG,JPEG,PNG}',
  { eager: true, import: 'default' },
)

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

function toTitle(folder: string) {
  return folder.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

const grouped = new Map<string, { path: string; url: string }[]>()
for (const [path, url] of Object.entries(files)) {
  const folder = path.split('/')[2]
  if (!grouped.has(folder)) grouped.set(folder, [])
  grouped.get(folder)!.push({ path, url })
}

export const collections: Collection[] = [...grouped.entries()]
  .sort(([a], [b]) => byName.compare(a, b))
  .map(([folder, items]) => ({
    id: folder,
    title: toTitle(folder),
    images: items.sort((a, b) => byName.compare(a.path, b.path)).map((i) => i.url),
  }))
