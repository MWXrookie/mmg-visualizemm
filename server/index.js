/**
 * MMG_VisualizeMM 后端服务
 * - 静态托管前端构建产物 (web/dist)
 * - AI 中继：/api/test-key 与 /api/chat（BYOK：Key 由浏览器传入，服务器不持久化）
 * 启动：node --use-system-ca server/index.js
 */
import express from 'express'
import { isTestServer } from './data-directory.js'
import fs from 'node:fs'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { searchKnowledge, knowledgeStats } from './knowledge.js'
import { parseRouter } from './parse.js'
import { relayRouter } from './relay.js'
import { createTelemetryRouter, initTelemetryTable } from './telemetry.js'
import { createWorkspaceRouter, openWorkspaceDatabase, workspaceSchemaVersion } from './workspaces.js'

const app = express()
const PORT = process.env.PORT || 3088
const db = openWorkspaceDatabase()
initTelemetryTable(db)

app.disable('x-powered-by')
// The fallback parser skips requests already parsed by a route's upload middleware.
app.post(['/api/parse', '/api/pdf-preview', '/api/workspaces', '/api/workspaces/import'], express.json({ limit: '100mb' }))
app.use(express.json({ limit: '2mb' }))

app.use(relayRouter, parseRouter, createWorkspaceRouter(db), createTelemetryRouter(db))

app.get('/api/health', (_req, res) => {
  const name = 'mmg-visualizemm'
  const time = new Date().toISOString()
  try {
    db.prepare('SELECT 1').get()
    if (isTestServer) res.set('X-MMG-Test-Pid', String(process.pid))
    res.json({ ok: true, name, time, dbOk: true, schemaVersion: workspaceSchemaVersion(db) })
  } catch {
    res.status(503).json({ ok: false, name, time, dbOk: false, schemaVersion: null })
  }
})

// 知识库状态：论文数 / 分块数（按类型）/ embedding 来源
app.get('/api/knowledge/stats', (_req, res) => {
  // 只读状态，避免打开状态页触发外部向量请求或在 URL 中传递凭据。
  res.json({ ok: true, ...knowledgeStats() })
})

// 检索：POST /api/knowledge/search { query, baseUrl, apiKey, embedModel, topK }
app.post('/api/knowledge/search', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}
    const { query, baseUrl, apiKey, embedModel, proxyUrl, topK } = body
    if (typeof query !== 'string' || !query.trim()) return res.status(400).json({ ok: false, message: '缺少检索词 query' })
    const provider = { baseUrl: String(baseUrl || ''), apiKey: String(apiKey || ''), embedModel: String(embedModel || ''), proxyUrl: String(proxyUrl || '') }
    const hits = await searchKnowledge(query.trim(), provider, Math.max(1, Math.min(Math.trunc(Number(topK)) || 4, 8)))
    res.json({ ok: true, hits, count: hits.length })
  } catch (e) {
    res.status(500).json({ ok: false, message: `检索失败：${e.message}` })
  }
})

/* ---------- 静态托管 ---------- */
const distDir = path.join(import.meta.dirname, '..', 'web', 'dist')
if (fs.existsSync(distDir)) {
  // Vite 产物带内容指纹，可长缓存；index.html 与 SPA 回退页不缓存
  app.use(express.static(distDir, {
    maxAge: '7d',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache')
    },
  }))
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(path.join(distDir, 'index.html'))
  })
  console.log(`[static] 托管 ${distDir}`)
} else {
  app.get('/', (_req, res) => {
    res
      .status(200)
      .send('<h3>MMG_VisualizeMM 后端已运行</h3><p>前端未构建：先执行 <code>npm run build</code>，或开发时运行 <code>npm run dev</code>（Vite 代理到本服务）。</p>')
  })
}

/* ---------- 错误处理（400 非法 JSON 与 413 超大请求体返回 JSON 而非默认 HTML） ---------- */
app.use((err, _req, res, next) => {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({ ok: false, code: 'TOO_LARGE', message: '文件过大：单次上传请控制在 70MB 以内（可将大表拆分为多个附件）' })
  }
  if (err && (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400))) {
    return res.status(400).json({ ok: false, code: 'INVALID_JSON', message: '请求体 JSON 格式不正确' })
  }
  next(err)
})

const localOnly = isTestServer || process.env.MMG_LOCAL_ONLY === '1'
const server = app.listen(PORT, localOnly ? '127.0.0.1' : undefined, () => {
  if (localOnly) {
    console.log(`[server] MMG ${isTestServer ? '隔离环境' : '本机工作台'} http://127.0.0.1:${PORT}`)
    return
  }
  // 监听所有网卡（0.0.0.0）：本机用 127.0.0.1，局域网内其他人用本机局域网 IP
  const nets = networkInterfaces()
  const lanIps = []
  for (const name of Object.keys(nets)) {
    for (const ni of nets[name] || []) {
      if (ni.family === 'IPv4' && !ni.internal) lanIps.push(ni.address)
    }
  }
  const lan = lanIps.length > 0 ? lanIps.map((ip) => `http://${ip}:${PORT}`).join(' 或 ') : '（未检测到局域网 IP）'
  console.log(`[server] MMG_VisualizeMM 后端已启动`)
  console.log(`  · 本机访问: http://127.0.0.1:${PORT}`)
  console.log(`  · 局域网访问(同一网络的其他设备): ${lan}`)
})

let shuttingDown = false
function shutdown() {
  if (shuttingDown) return
  shuttingDown = true

  // Let active requests finish before closing the database they may still use.
  server.close((serverError) => {
    if (serverError) {
      console.error('[shutdown] HTTP server:', serverError)
      process.exitCode = 1
    }
    try {
      db.close()
    } catch (error) {
      console.error('[shutdown] SQLite:', error)
      process.exitCode = 1
    }
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
