import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import * as ts from 'typescript'
import { defineConfig, type Plugin, type ViteDevServer } from 'vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const LIRIK_FILE = path.resolve(rootDir, 'public/lirik.ts')
const LIRIK_VIRTUAL_ID = 'virtual:lirik'
const LIRIK_RESOLVED_ID = `\0${LIRIK_VIRTUAL_ID}`

function lirikPlugin(): Plugin {
  const refresh = (server: ViteDevServer) => {
    const mod = server.moduleGraph.getModuleById(LIRIK_RESOLVED_ID)
    if (mod) server.moduleGraph.invalidateModule(mod)
    server.ws.send({ type: 'full-reload' })
  }

  return {
    name: 'algorion-lirik',
    configureServer(server) {
      server.watcher.add(LIRIK_FILE)
      server.watcher.on('change', (file) => {
        if (path.resolve(file) === LIRIK_FILE) refresh(server)
      })
    },
    resolveId(id) {
      if (id === LIRIK_VIRTUAL_ID) return LIRIK_RESOLVED_ID
    },
    load(id) {
      if (id !== LIRIK_RESOLVED_ID) return null
      this.addWatchFile(LIRIK_FILE)

      const source = fs.readFileSync(LIRIK_FILE, 'utf8')
      const result = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
        fileName: LIRIK_FILE,
      })

      return result.outputText
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), lirikPlugin()],
  server: {
    proxy: {
      '/puncak.json': {
        target: 'https://photos.algorion.me',
        changeOrigin: true,
      },
    },
  },
})
