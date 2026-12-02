// Shrinks the bundled photos in public/images to the size they are shown at, and writes a WebP copy next to each JPG.
// The site serves the WebP (much smaller) and keeps the JPG as a fallback.
//   npm run images            only new photos (no .webp yet)
//   npm run images -- --force  redo everything
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.resolve('public/images')
const force = process.argv.includes('--force')

// Longest side, per folder. Product/poster cards are shown at most ~480px wide (×2 for sharp screens).
const MAX_SIDE = { products: 960, lifestyle: 1152, scents: 640, hero: 1600, about: 1600 }
const JPEG = { quality: 74, mozjpeg: true, progressive: true }
const WEBP = { quality: 72, effort: 6 }

async function* jpgs(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* jpgs(full)
    else if (/\.jpe?g$/i.test(entry.name)) yield full
  }
}

const exists = (p) => stat(p).then(() => true, () => false)
const kb = (n) => `${Math.round(n / 1024)} KB`

let before = 0
let after = 0
for await (const file of jpgs(ROOT)) {
  const webp = file.replace(/\.jpe?g$/i, '.webp')
  if (!force && (await exists(webp))) continue

  const folder = path.relative(ROOT, file).split(path.sep)[0]
  const max = MAX_SIDE[folder] ?? 1280
  const input = await readFile(file)
  const meta = await sharp(input).metadata()
  const resize = Math.max(meta.width, meta.height) > max ? { width: meta.width >= meta.height ? max : undefined, height: meta.height > meta.width ? max : undefined, withoutEnlargement: true } : null

  const base = () => (resize ? sharp(input).rotate().resize(resize) : sharp(input).rotate())
  const jpg = await base().jpeg(JPEG).toBuffer()
  const keepJpg = jpg.length < input.length
  if (keepJpg) await sharp(jpg).toFile(file)
  await base().webp(WEBP).toFile(webp)

  const webpSize = (await stat(webp)).size
  before += input.length
  after += webpSize
  console.log(`${path.relative(ROOT, file).padEnd(36)} ${kb(input.length).padStart(7)} → jpg ${kb(keepJpg ? jpg.length : input.length).padStart(6)}, webp ${kb(webpSize).padStart(6)}`)
}
if (before) console.log(`\nTotal: ${kb(before)} → ${kb(after)} served as WebP (${Math.round((1 - after / before) * 100)}% smaller)`)
else console.log('Nothing to do (all photos already have a WebP copy). Use --force to redo.')
