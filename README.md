# Snowlight Memories


A personal Christmas card you can walk around in: a 3D Christmas tree glowing under the northern lights, with your own photos hanging in gold frames around it and your own music driving the lights. Visitors can look, click and play; they cannot change anything. Everything they see is set by you in one file.

## What visitors can do

- Drag to rotate the tree, scroll or pinch to zoom.
- Click (or tap) the star to make it blaze, an ornament to ring it, a gift to pop its lid, or the snow for a little shimmer.
- Point at a photo frame to bring it closer; click it to open a large in-page viewer with its caption (swipe, arrow keys, Escape to close).
- Press and hold anywhere to burst the tree into starlight.
- Play or pause the music, and skip tracks when there is more than one.
- Turn on hand gestures (camera, processed only in the browser): move a finger to steer, pinch to grab a photo, open the palm to burst.
- Keyboard: Tab to the scene, then arrow keys rotate, `+`/`-` zoom, `S` star, `G` gift, `O` ornament, `P` photos, hold `Space` to burst.

Reduced-motion settings are respected, and `?lite` at the end of the address gives a lighter version for slow devices.

## Make it yours: `src/site.config.js`

This is the only file you need to edit:

```js
export default {
  name: 'Alex',                 // shown before the greeting; '' to leave it out
  greeting: 'May the starlight of this night find its way to you.',
  mode: 'tree',                 // 'tree' or 'float' (the tree dissolves into drifting stars)
  particles: 6000,              // 1000 to 10000
  ornaments: 220,               // 0 to 600
  gifts: 220,                   // 0 to 600
  colors: { sparkle: '#ffd98a', accent: '#ff5964', giftWrap: '#a02a41', giftWrapAlt: '#2d7561', ornament: '#f2c14e' },
  photos: [
    { file: 'first-snow.jpg', title: 'First snow', text: 'A longer note shown in the large viewer.' },
    { file: 'cabin.heic', title: 'The cabin' },
  ],
  music: [
    { file: 'jingle.mp3', title: 'Jingle Bells' },
  ],
}
```

Values that are missing or out of range fall back to the defaults, so a typo cannot break the page.

## Add your photos and music

1. Put photos in `public/my-photos/` (JPG, PNG, WebP or HEIC).
2. Put songs in `public/my-music/` (MP3 or M4A).
3. List them in `src/site.config.js` under `photos` and `music` to choose the order and write captions. If a list is empty, every file in that folder is used in filename order.
4. Run `npm run dev` (or `npm run build`). While the dev server runs, changes to the config or either folder rebuild the album and reload the page automatically.

Photos are converted to WebP (longest side 1800 px, EXIF rotation applied) into `public/generated/`, which is rebuilt every time and not committed. HEIC files are converted with macOS's built-in `sips`; on other systems, export them as JPG first. Only the converted copies go into the final site, not your originals.

When `public/my-music` is empty, a built-in Christmas tune plays (Ikson's "Christmas", falling back to a music-box "Silent Night" that ships with the project).

### Captions

Each photo has a `caption` with a short `title` (up to 60 characters) and an optional longer `text` (up to 280 characters).

- The `title` is engraved on a small plaque under the 3D frame and shown in the album.
- Both `title` and `text` are shown under the photo in the large viewer.

`npm run media` writes them into `public/generated/media-manifest.json`. Other tools can read the same data in the browser:

```js
import { loadAlbum } from './src/media.js'
const { photos, music, site } = await loadAlbum()
// photos[i] = { id, file, name, url, width, height, caption: { title, text } }
// music[i]  = { id, title, src }
```


## Run it

Needs Node.js 22.12+ and npm or pnpm.

```sh
pnpm install     # or: npm install
pnpm dev         # open the address it prints
```

Production build:

```sh
pnpm build
pnpm preview
```

The build in `dist/` is a static site; any static host works (for example `npx wrangler pages deploy dist` on Cloudflare Pages, or Netlify with `npm run build` and publish directory `dist`).

## Tech

React 19 · Three.js r181 · Vite 6 · @mediapipe/hands · lucide-react · sharp (build-time photo conversion)

## Assets and licenses

- Code is MIT licensed, see [LICENSE](LICENSE).
- Cormorant Garamond is distributed under the SIL Open Font License; the license file is in `public/fonts/`.
- Hand tracking uses [MediaPipe Hands](https://developers.google.com/mediapipe) (Apache-2.0).
- The default music is Ikson's "Christmas", loaded from an external link; when it is unavailable, the project's own music-box arrangement of "Silent Night" plays.
This snapshot includes converted photos and music. Run npm install and npm run build to use them. Run npm run media only when replacing the album from originals. The cover recording and personal photos are excluded from the code license.
