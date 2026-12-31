import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'url'
import path from 'path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const webDir = path.dirname(fileURLToPath(import.meta.url))
const runtime = path.dirname(createRequire(import.meta.url).resolve('pyodide'))
const pythonCore = {
  name: 'mmg-python-core',
  apply: 'build',
  generateBundle() {
    for (const name of ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'pyodide-lock.json', 'python_stdlib.zip']) {
      this.emitFile({ type: 'asset', fileName: 'python-core/' + name, source: readFileSync(path.join(runtime, name)) })
    }
  },
}

export default defineConfig({
  root: webDir,
  base: './',
  plugins: [react(), pythonCore],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:3088',
    },
  },
  build: {
    outDir: path.join(webDir, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Keep vendor libraries and stage bundles separated so every chunk stays
        // well below esbuild's 1 MiB temp-input threshold on Windows while avoiding
        // circular chunks. Secondary sub-surfaces are further split via React.lazy().
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/')
          if (normalized.includes('node_modules/katex')) return 'math-renderer'
          if (normalized.includes('node_modules/')) return 'vendor'
          if (normalized.includes('/src/university/')) return 'university-app'
        },
      },
    },
  },
})
