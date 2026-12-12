import { execFile } from 'node:child_process'
import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const root = import.meta.dirname

// public/my-photos holds the owner's original files (possibly large or HEIC).
// The site only uses the converted copies in public/generated/my-photos, so the
// originals are dropped from the production bundle.
const dropOriginalPhotos = () => {
  let outDir = 'dist'
  return {
    name: 'drop-original-photos',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir) },
    closeBundle() { rmSync(resolve(outDir, 'my-photos'), { recursive: true, force: true }) },
  }
}

// While `npm run dev` is running, rebuild the album whenever src/site.config.js,
// public/my-photos or public/my-music change, then reload the page.
const watchMedia = () => ({
  name: 'watch-owner-media',
  apply: 'serve',
  configureServer(server) {
    const watched = [resolve(root, 'src/site.config.js'), resolve(root, 'public/my-photos'), resolve(root, 'public/my-music')]
    let timer
    const rebuild = file => {
      if (!watched.some(path => file === path || file.startsWith(path + '/'))) return
      clearTimeout(timer)
      timer = setTimeout(() => execFile(process.execPath, [resolve(root, 'scripts/build-media.mjs')], (error, stdout, stderr) => {
        process.stdout.write(stdout)
        if (stderr) process.stderr.write(stderr)
        if (!error) server.ws.send({ type: 'full-reload' })
      }), 250)
    }
    server.watcher.add(watched)
    for (const event of ['add', 'change', 'unlink']) server.watcher.on(event, rebuild)
  },
})

export default defineConfig({
  base: './',
  plugins: [react(), dropOriginalPhotos(), watchMedia()],
})
