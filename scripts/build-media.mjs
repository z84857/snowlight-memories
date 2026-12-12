// Builds the owner's album and soundtrack from src/site.config.js.
//
//   public/my-photos/*.{jpg,jpeg,png,webp,heic,heif,avif}  -> public/generated/my-photos/*.webp
//   public/my-music/*.{mp3,m4a,aac,ogg,wav}                -> served as-is
//   order + captions from src/site.config.js               -> public/generated/media-manifest.json
//
// Runs automatically before `dev` and `build`. Re-run by hand with `npm run media`.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, extname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const photoDir = join(root, 'public/my-photos')
const musicDir = join(root, 'public/my-music')
const outDir = join(root, 'public/generated')
const outPhotos = join(outDir, 'my-photos')
const MAX_EDGE = 1800
const QUALITY = 82

const photoExt = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.avif'])
const musicExt = new Set(['.mp3', '.m4a', '.aac', '.ogg', '.wav'])
const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

let sharp = null
try { sharp = (await import('sharp')).default } catch {
  console.warn('[media] sharp is not installed; photos will be copied without conversion (HEIC will be skipped).')
}

const list = (dir, exts) => existsSync(dir)
  ? readdirSync(dir).filter(file => !file.startsWith('.') && exts.has(extname(file).toLowerCase())).sort(natural.compare)
  : []
const slug = file => basename(file, extname(file)).normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'photo'
const prettify = file => basename(file, extname(file)).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()

async function readConfig() {
  const file = join(root, 'src/site.config.js')
  try {
    const module = await import(pathToFileURL(file).href + '?t=' + statSync(file).mtimeMs)
    return module.default ?? {}
  } catch (error) {
    console.warn('[media] could not read src/site.config.js:', error.message)
    return {}
  }
}
// Config entries may be a file name string or { file, title, text }.
const entry = value => typeof value === 'string' ? { file: value } : value && typeof value === 'object' ? value : null
// Picks files in config order (when the list is non-empty) or folder order.
function choose(files, listed, kind) {
  const entries = (Array.isArray(listed) ? listed : []).map(entry).filter(item => item?.file)
  if (!entries.length) return files.map(file => ({ file }))
  const lookup = new Map(files.map(file => [file.toLowerCase(), file]))
  return entries.flatMap(item => {
    const file = lookup.get(String(item.file).toLowerCase())
    if (!file) {
      console.warn(`[media] ${kind} "${item.file}" is listed in src/site.config.js but is not in public/my-${kind === 'photo' ? 'photos' : 'music'}.`)
      return []
    }
    return [{ ...item, file }]
  })
}
function cleanCaption(value) {
  const title = String(value?.title ?? '').trim().slice(0, 60)
  const text = String(value?.text ?? '').trim().slice(0, 280)
  return { title, text }
}

// HEIC needs a decoder sharp's prebuilt binary does not ship; macOS `sips` can do it.
function heicToJpeg(source) {
  const target = join(tmpdir(), `aurora-${process.pid}-${Date.now()}.jpg`)
  try {
    execFileSync('sips', ['-s', 'format', 'jpeg', source, '--out', target], { stdio: 'ignore' })
    return target
  } catch { return null }
}

async function convert(file, target) {
  const source = join(photoDir, file)
  const ext = extname(file).toLowerCase()
  if (!sharp) {
    if (ext === '.heic' || ext === '.heif') return null
    writeFileSync(target, readFileSync(source))
    return { width: 0, height: 0 }
  }
  // Keep already optimized, metadata-free single-frame WebP files lossless on import.
  if (ext === '.webp') {
    const m = await sharp(source).metadata()
    if (Math.max(m.width, m.height) <= MAX_EDGE && !m.exif && !m.icc && !m.xmp && !m.iptc && !m.pages) {
      writeFileSync(target, readFileSync(source))
      return { width: m.width, height: m.height }
    }
  }
  let input = source, temp = null
  const encode = async from => {
    const info = await sharp(from).rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: QUALITY }).toFile(target)
    return { width: info.width, height: info.height }
  }
  try {
    return await encode(input)
  } catch (error) {
    if (ext !== '.heic' && ext !== '.heif') throw error
    temp = heicToJpeg(source)
    if (!temp) {
      console.warn(`[media] skipped ${file}: HEIC needs macOS (sips) to convert. Export it as JPG instead.`)
      return null
    }
    input = temp
    return await encode(input)
  } finally {
    if (temp) rmSync(temp, { force: true })
  }
}

mkdirSync(outPhotos, { recursive: true })
const config = await readConfig()
// Sizes from the last run, so unchanged photos are not converted again.
const previous = new Map()
try {
  for (const photo of JSON.parse(readFileSync(join(outDir, 'media-manifest.json'), 'utf8')).photos ?? [])
    previous.set(basename(photo.src), { width: photo.width, height: photo.height })
} catch {}
const photos = []
const used = new Set()
for (const item of choose(list(photoDir, photoExt), config.photos, 'photo')) {
  const file = item.file
  let name = slug(file)
  while (used.has(name)) name += '-1'
  used.add(name)
  const outFile = sharp || extname(file).toLowerCase() === '.webp' ? name + '.webp' : name + extname(file).toLowerCase()
  const target = join(outPhotos, outFile)
  const sourceTime = statSync(join(photoDir, file)).mtimeMs
  let size = null
  const cached = previous.get(outFile)
  if (cached && existsSync(target) && statSync(target).mtimeMs >= sourceTime) size = cached
  if (!size) {
    try { size = await convert(file, target) } catch (error) {
      console.warn(`[media] skipped ${file}: ${error.message}`)
      size = null
    }
    if (!size) continue
  }
  const thumb = join(outDir, 'thumbs', name + '.webp')
  if (sharp && (!existsSync(thumb) || statSync(thumb).mtimeMs < statSync(target).mtimeMs)) {
    mkdirSync(join(outDir, 'thumbs'), { recursive: true })
    await sharp(target).resize(384, 384).webp({ quality: 80 }).toFile(thumb)
  }
  photos.push({
    thumb: sharp ? 'generated/thumbs/' + name + '.webp' : undefined,
    id: 'my-' + name,
    file,
    name: prettify(file),
    src: 'generated/my-photos/' + outFile,
    width: size.width,
    height: size.height,
    caption: cleanCaption(item),
  })
}

// Remove converted files whose source is gone.
const keep = new Set(photos.map(photo => basename(photo.src)))
for (const file of readdirSync(outPhotos)) if (!keep.has(file)) rmSync(join(outPhotos, file), { force: true })

const thumbs = new Set(photos.map(photo => photo.thumb).filter(Boolean))
for (const file of list(join(outDir, 'thumbs'), photoExt)) {
  if (!thumbs.has('generated/thumbs/' + file)) rmSync(join(outDir, 'thumbs', file))
}

const music = choose(list(musicDir, musicExt), config.music, 'track').map(({ file, title }) => ({
  id: 'music-' + slug(file),
  title: String(title || prettify(file)).slice(0, 80),
  src: 'my-music/' + encodeURIComponent(file),
}))

writeFileSync(join(outDir, 'media-manifest.json'), JSON.stringify({ photos, music }, null, 2) + '\n')
console.log(`[media] ${photos.length} photo(s), ${music.length} track(s) -> public/generated/media-manifest.json`)
