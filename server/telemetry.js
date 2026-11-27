import { Router } from 'express'

const MAX_FIELD_LEN = 64
const MAX_TARGET_LEN = 120
const MAX_META_BYTES = 2048
const SENSITIVE_KEY_RE = /^(api[-_]?key|authorization|token|secret|password)$/i

export function initTelemetryTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usage_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      workspace_id TEXT DEFAULT '',
      page TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT DEFAULT '',
      meta TEXT DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_usage_events_ts ON usage_events(ts DESC);
  `)
}

function sanitizeMeta(raw) {
  if (raw == null) return '{}'
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    const err = new Error('meta 必须是 JSON 对象')
    err.status = 400
    throw err
  }
  const clean = {}
  for (const [k, v] of Object.entries(raw)) {
    if (SENSITIVE_KEY_RE.test(k)) continue
    clean[k] = v
  }
  const serialized = JSON.stringify(clean)
  if (Buffer.byteLength(serialized, 'utf8') > MAX_META_BYTES) {
    const err = new Error(`meta 体积不能超过 ${MAX_META_BYTES} 字节`)
    err.status = 400
    throw err
  }
  return serialized
}

function csvCell(v) {
  const s = String(v ?? '')
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function createTelemetryRouter(db) {
  const router = Router()

  router.post('/api/telemetry/event', (req, res) => {
    try {
      const b = req.body || {}
      const page = typeof b.page === 'string' ? b.page.trim() : ''
      const action = typeof b.action === 'string' ? b.action.trim() : ''
      if (!page || page.length > MAX_FIELD_LEN || !action || action.length > MAX_FIELD_LEN) {
        return res.status(400).json({ ok: false, message: 'page 和 action 必须为非空短字符串' })
      }
      const workspaceId = typeof b.workspaceId === 'string' ? b.workspaceId.trim().slice(0, MAX_TARGET_LEN) : ''
      const target = typeof b.target === 'string' ? b.target.trim().slice(0, MAX_TARGET_LEN) : ''
      const meta = sanitizeMeta(b.meta)
      db.prepare(`
        INSERT INTO usage_events (ts, workspace_id, page, action, target, meta)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(Date.now(), workspaceId, page, action, target, meta)
      res.status(201).json({ ok: true })
    } catch (e) {
      res.status(e.status || 500).json({ ok: false, message: e.message || '记录失败' })
    }
  })

  router.get('/api/telemetry/summary', (req, res) => {
    try {
      const wsId = typeof req.query.workspaceId === 'string' ? req.query.workspaceId.trim() : ''
      const rows = wsId
        ? db.prepare('SELECT id, ts, workspace_id, page, action, target, meta FROM usage_events WHERE workspace_id = ? ORDER BY ts DESC, id DESC').all(wsId)
        : db.prepare('SELECT id, ts, workspace_id, page, action, target, meta FROM usage_events ORDER BY ts DESC, id DESC').all()

      const byPage = {}
      const byAction = {}
      const thoughtNodesByKind = {}
      const feedback = { up: 0, down: 0 }
      const codeRuns = { total: 0, errors: 0 }

      for (const r of rows) {
        byPage[r.page] = (byPage[r.page] || 0) + 1
        byAction[r.action] = (byAction[r.action] || 0) + 1
        if (r.action === 'thought_node_add' && r.target) {
          thoughtNodesByKind[r.target] = (thoughtNodesByKind[r.target] || 0) + 1
        } else if (r.action === 'tutor_feedback') {
          if (r.target === 'up') feedback.up++
          else if (r.target === 'down') feedback.down++
        } else if (r.action === 'code_run') {
          codeRuns.total++
        } else if (r.action === 'code_error') {
          codeRuns.total++
          codeRuns.errors++
        }
      }

      const recentEvents = rows.slice(0, 30).map((r) => ({
        id: r.id,
        ts: r.ts,
        workspaceId: r.workspace_id,
        page: r.page,
        action: r.action,
        target: r.target,
      }))

      res.json({
        ok: true,
        totalEvents: rows.length,
        byPage,
        byAction,
        feedback,
        codeRuns,
        thoughtNodesByKind,
        recentEvents,
      })
    } catch (e) {
      res.status(500).json({ ok: false, message: `读取使用记录失败：${e.message}` })
    }
  })

  router.get('/api/telemetry/export', (req, res) => {
    try {
      const wsId = typeof req.query.workspaceId === 'string' ? req.query.workspaceId.trim() : ''
      const rows = wsId
        ? db.prepare('SELECT ts, workspace_id, page, action, target, meta FROM usage_events WHERE workspace_id = ? ORDER BY ts DESC, id DESC').all(wsId)
        : db.prepare('SELECT ts, workspace_id, page, action, target, meta FROM usage_events ORDER BY ts DESC, id DESC').all()

      const lines = ['时间,工作区,页面,动作,对象,详情']
      for (const r of rows) {
        lines.push([
          new Date(r.ts).toISOString(),
          r.workspace_id,
          r.page,
          r.action,
          r.target,
          r.meta,
        ].map(csvCell).join(','))
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', 'attachment; filename="mmg-usage-log.csv"')
      res.send('\uFEFF' + lines.join('\n'))
    } catch (e) {
      res.status(500).json({ ok: false, message: `导出使用记录失败：${e.message}` })
    }
  })

  router.delete('/api/telemetry', (_req, res) => {
    try {
      db.prepare('DELETE FROM usage_events').run()
      res.json({ ok: true })
    } catch (e) {
      res.status(500).json({ ok: false, message: `清空使用记录失败：${e.message}` })
    }
  })

  return router
}
