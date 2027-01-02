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

const studentOnly = process.env.MMG_STUDENT_ONLY === '1'
const STUDENT_ONLY_STUB_ID = '\0mmg-student-only-teacher-stub'
const studentOnlyStrip = {
  name: 'mmg-student-only-strip',
  enforce: 'pre',
  resolveId(source) {
    if (!studentOnly) return null
    const normalized = source.replace(/\\/g, '/')
    if (
      normalized.endsWith('/teacher/TeacherGuide.jsx') ||
      normalized.endsWith('/compare/GroupCompare.jsx') ||
      normalized.endsWith('/teacher/lessonPlans.js') ||
      normalized.endsWith('/compare/compareDemoPacks.js')
    ) {
      return STUDENT_ONLY_STUB_ID
    }
    return null
  },
  load(id) {
    if (id !== STUDENT_ONLY_STUB_ID) return null
    return 'export default function TeacherMaterialUnavailable(){return null}\n'
  },
}

export default defineConfig({
  root: webDir,
  base: './',
  plugins: [studentOnlyStrip, react(), pythonCore],
  define: {
    __MMG_STUDENT_ONLY__: JSON.stringify(studentOnly),
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:3088',
    },
  },
  build: {
    outDir: path.join(webDir, studentOnly ? 'dist-student' : 'dist'),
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
