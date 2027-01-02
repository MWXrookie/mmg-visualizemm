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
        // Split heavy leaf modules and stage bundles into acyclic chunks so every
        // bundle stays well below Vite's 500 kB warning and esbuild's 1 MiB Windows
        // temp-input limit. Secondary sub-surfaces are further split via React.lazy().
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/')
          if (normalized.includes('node_modules/katex')) return 'math-renderer'
          if (normalized.includes('node_modules/')) return 'vendor'
          if (normalized.includes('/src/university/cards-rich/')) return 'university-rich-cards'
          if (/\/src\/university\/(ExtraUniversityLabs\.jsx|extraLabsMath\.js|extra-labs\.css)$/.test(normalized)) {
            return 'university-labs-extra'
          }
          if (/\/src\/university\/(Batch2UniversityLabs\.jsx|batch2LabsMath\.js|batch2-labs\.css)$/.test(normalized)) {
            return 'university-labs-batch2'
          }
          if (/\/src\/university\/(Batch3UniversityLabs\.jsx|batch3LabsMath\.js|batch3-labs\.css)$/.test(normalized)) {
            return 'university-labs-batch3'
          }
          if (/\/src\/university\/(Batch4UniversityLabs\.jsx|batch4LabsMath\.js|batch4-labs\.css)$/.test(normalized)) {
            return 'university-labs-batch4'
          }
          if (normalized.includes('/src/university/')) return 'university-app'
        },
      },
    },
  },
})
