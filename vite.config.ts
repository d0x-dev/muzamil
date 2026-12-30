import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const VIRTUAL_ID = 'virtual:gallery-images'
const RESOLVED_ID = '\0' + VIRTUAL_ID
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'])
const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
}

function readGalleryFiles(galleryDir: string): string[] {
  if (!fs.existsSync(galleryDir)) return []
  return fs
    .readdirSync(galleryDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && IMAGE_EXTS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
}

/**
 * Automatically exposes image files placed in root `/gallery` as `virtual:gallery-images`,
 * serves them during `vite dev`, and copies them into `dist/gallery/` on `vite build`.
 */
function rootGalleryPlugin(): Plugin {
  const galleryDir = path.resolve(__dirname, 'gallery')
  let outDir = path.resolve(__dirname, 'dist')

  return {
    name: 'root-gallery-plugin',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
    },
    load(id) {
      if (id !== RESOLVED_ID) return
      const files = readGalleryFiles(galleryDir)
      const urls = files.map((file) => `gallery/${encodeURIComponent(file)}`)
      return `export const galleryImages = ${JSON.stringify(urls)};\nexport default galleryImages;\n`
    },
    configureServer(server) {
      if (!fs.existsSync(galleryDir)) {
        fs.mkdirSync(galleryDir, { recursive: true })
      }
      server.watcher.add(galleryDir)
      const invalidate = (changedPath: string) => {
        if (!changedPath.startsWith(galleryDir)) return
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) {
          server.moduleGraph.invalidateModule(mod)
          server.ws.send({ type: 'full-reload' })
        }
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)

      server.middlewares.use('/gallery', (req, res, next) => {
        const rawUrl = (req.url ?? '').split('?')[0]
        const decoded = decodeURIComponent(rawUrl.replace(/^\/+/, ''))
        if (!decoded || decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) {
          next()
          return
        }
        const filePath = path.resolve(galleryDir, decoded)
        if (!filePath.startsWith(galleryDir + path.sep) || !fs.existsSync(filePath)) {
          next()
          return
        }
        const ext = path.extname(filePath).toLowerCase()
        if (!IMAGE_EXTS.has(ext)) {
          next()
          return
        }
        res.setHeader('Content-Type', MIME_BY_EXT[ext] ?? 'application/octet-stream')
        fs.createReadStream(filePath).pipe(res)
      })
    },
    writeBundle() {
      const files = readGalleryFiles(galleryDir)
      if (files.length === 0) return
      const destDir = path.join(outDir, 'gallery')
      fs.mkdirSync(destDir, { recursive: true })
      for (const file of files) {
        fs.copyFileSync(path.join(galleryDir, file), path.join(destDir, file))
      }
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), rootGalleryPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
