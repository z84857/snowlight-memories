// The owner's album and soundtrack, resolved by scripts/build-media.mjs from
// src/site.config.js, public/my-photos and public/my-music.
//
//
//   import { loadAlbum } from './media'
//   const { photos, music, site } = await loadAlbum()
//   photos[i] = { id, file, name, url, width, height, caption: { title, text } }
//   music[i]  = { id, title, src }
import site from './site.config.js'

const base = import.meta.env.BASE_URL
const url = path => new URL(base + path, location.href).href
const text = (value, max) => String(value ?? '').trim().slice(0, max)

export function cleanCaption(value) {
  return { title: text(value?.title, 60), text: text(value?.text, 280) }
}

const clamp = (value, min, max, fallback) => Number.isFinite(Number(value)) ? Math.min(max, Math.max(min, Math.round(Number(value)))) : fallback
const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(String(value ?? '')) ? value : fallback
const colors = site.colors ?? {}
const effects = site.effects ?? {}
const amount = (value, fallback = 1) => Number.isFinite(Number(value)) ? Math.min(2, Math.max(0, Number(value))) : fallback

// Site settings with every value checked, so a typo in the config cannot break the page.
export const siteConfig = Object.freeze({
  name: text(site.name, 40),
  greeting: text(site.greeting, 120) || 'May the starlight of this night find its way to you.',
  mode: site.mode === 'float' ? 'float' : 'tree',
  particles: clamp(site.particles, 1000, 10000, 6000),
  ornaments: clamp(site.ornaments, 0, 600, 220),
  gifts: clamp(site.gifts, 0, 600, 220),
  colors: Object.freeze({
    sparkle: color(colors.sparkle, '#ffd98a'),
    accent: color(colors.accent, '#ff5964'),
    giftWrap: color(colors.giftWrap, '#a02a41'),
    giftWrapAlt: color(colors.giftWrapAlt, '#2d7561'),
    ornament: color(colors.ornament, '#f2c14e'),
  }),
  effects: Object.freeze(Object.fromEntries(
    ['starRays', 'twinkle', 'bokeh', 'frost', 'embers', 'auroraReflections', 'musicGlow', 'bloom'].map(key => [key, amount(effects[key], key === 'bokeh' ? 0 : 1)]),
  )),
})

let album
export function loadAlbum() {
  album ??= fetch(base + 'generated/media-manifest.json', { cache: 'no-cache' })
    .then(response => response.ok ? response.json() : {})
    .catch(() => ({}))
    .then(data => ({
      site: siteConfig,
      photos: (Array.isArray(data.photos) ? data.photos : []).map(photo => ({
        id: photo.id,
        file: photo.file,
        name: photo.name || photo.file || 'Photo',
        url: url(photo.src),
        thumb: url(photo.thumb || photo.src),
        width: photo.width,
        height: photo.height,
        caption: cleanCaption(photo.caption),
      })),
      music: (Array.isArray(data.music) ? data.music : []).map(track => ({
        id: track.id, title: track.title || 'Untitled track', src: url(track.src),
      })),
    }))
  return album
}
