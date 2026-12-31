import { Router } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { normalizeProblemDocument } from './parse.js'
import { workspaceDirectory } from './data-directory.js'

const WORKSPACE_BACKUP_FORMAT = 'mmg-workspace-backup'
const WORKSPACE_SCHEMA_VERSION = 2
const THOUGHT_BOARD_MAX_BYTES = 2 * 1024 * 1024

function migrateWorkspaceDatabase(db) {
  const currentDbSchemaVersion = workspaceSchemaVersion(db)
  if (currentDbSchemaVersion > WORKSPACE_SCHEMA_VERSION) {
    throw new Error(`数据库 schema 版本 ${currentDbSchemaVersion} 高于当前程序支持的版本 ${WORKSPACE_SCHEMA_VERSION}`)
  }
  if (currentDbSchemaVersion === WORKSPACE_SCHEMA_VERSION) return
  db.exec(`
    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      title TEXT DEFAULT '',
      problem_text TEXT DEFAULT '',
      problem_source_kind TEXT DEFAULT '',
      problem_pages TEXT DEFAULT '[]',
      attachments TEXT DEFAULT '[]',
      breakdown TEXT DEFAULT '[]',
      code TEXT DEFAULT '',
      overview TEXT DEFAULT '',
      created_at INTEGER,
      updated_at INTEGER,
      problem_document TEXT DEFAULT 'null',
      thought_board TEXT DEFAULT 'null'
    )
  `)
  const columns = new Set(db.prepare('PRAGMA table_info(workspaces)').all().map(column => column.name))
  for (const [name, definition] of [
    ['overview', `TEXT DEFAULT ''`],
    ['problem_source_kind', `TEXT DEFAULT ''`],
    ['problem_pages', `TEXT DEFAULT '[]'`],
    ['problem_document', `TEXT DEFAULT 'null'`],
    ['thought_board', `TEXT DEFAULT 'null'`],
  ]) {
    if (!columns.has(name)) db.exec(`ALTER TABLE workspaces ADD COLUMN ${name} ${definition}`)
  }
  db.exec(`PRAGMA user_version = ${WORKSPACE_SCHEMA_VERSION}`)
}

export function openWorkspaceDatabase() {
  // 测试和隔离部署可显式指定数据目录；默认行为仍保持为仓库根目录下的 data/。
  const dataDir = workspaceDirectory()
  fs.mkdirSync(dataDir, { recursive: true })
  const db = new DatabaseSync(path.join(dataDir, 'mmg.db'))
  try {
    db.exec('PRAGMA busy_timeout = 5000')
    // Serialize migration across processes. Closing on failure rolls back the transaction.
    db.exec('BEGIN IMMEDIATE')
    migrateWorkspaceDatabase(db)
    db.exec('COMMIT')
    db.exec('PRAGMA journal_mode = WAL')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

export function workspaceSchemaVersion(db) {
  return db.prepare('PRAGMA user_version').get().user_version
}

function parseJsonField(s) {
  try { return JSON.parse(s || '[]') } catch { return [] }
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function parseThoughtBoard(value) {
  try {
    const parsed = JSON.parse(value)
    return isPlainObject(parsed) ? parsed : null
  } catch {
    return null
  }
}

function thoughtBoardError(code, message, status) {
  return Object.assign(new Error(message), { code, status })
}

function serializeThoughtBoard(value) {
  if (value === null) return 'null'
  let serialized
  try {
    if (isPlainObject(value)) serialized = JSON.stringify(value)
  } catch { /* 无法序列化的对象按无效数据处理 */ }
  if (!serialized?.startsWith('{')) {
    throw thoughtBoardError('BAD_THOUGHT_BOARD', 'thoughtBoard 必须是对象或 null', 400)
  }
  if (Buffer.byteLength(serialized, 'utf8') > THOUGHT_BOARD_MAX_BYTES) {
    throw thoughtBoardError('THOUGHT_BOARD_TOO_LARGE', 'thoughtBoard 序列化后超过 2MB', 413)
  }
  return serialized
}

function respondWithWorkspaceError(res, error, fallbackMessage) {
  if (error.code === 'BAD_THOUGHT_BOARD' || error.code === 'THOUGHT_BOARD_TOO_LARGE') {
    return res.status(error.status).json({ ok: false, code: error.code, message: error.message })
  }
  if (typeof error.code === 'string' && error.code.startsWith('BACKUP_')) {
    return res.status(400).json({ ok: false, code: error.code, message: error.message })
  }
  return res.status(500).json({ ok: false, message: fallbackMessage })
}

function newWorkspaceId() {
  return `ws-${Date.now()}-${randomUUID().slice(0, 8)}`
}

function workspaceFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    problemText: row.problem_text,
    problemSourceKind: row.problem_source_kind || '',
    problemPages: parseJsonField(row.problem_pages),
    problemDocument: parseJsonField(row.problem_document || 'null'),
    attachments: parseJsonField(row.attachments),
    breakdown: parseJsonField(row.breakdown),
    code: row.code,
    overview: row.overview || '',
    thoughtBoard: parseThoughtBoard(row.thought_board),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function validateBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    const error = new Error('备份内容不是有效的 JSON 对象')
    error.code = 'BACKUP_INVALID'
    throw error
  }
  if (backup.format !== WORKSPACE_BACKUP_FORMAT) {
    const error = new Error('不是 MMG 工作区备份文件')
    error.code = 'BACKUP_FORMAT'
    throw error
  }
  const version = Number(backup.schemaVersion)
  if (!Number.isInteger(version) || version < 1) {
    const error = new Error('备份缺少有效的 schemaVersion')
    error.code = 'BACKUP_VERSION_INVALID'
    throw error
  }
  if (version > WORKSPACE_SCHEMA_VERSION) {
    const error = new Error(`备份版本 ${version} 高于当前支持的版本 ${WORKSPACE_SCHEMA_VERSION}，请升级 MMG 后再导入`)
    error.code = 'BACKUP_VERSION_NEWER'
    throw error
  }
  const source = backup.workspace
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    const error = new Error('备份中缺少 workspace 对象')
    error.code = 'BACKUP_WORKSPACE_MISSING'
    throw error
  }
  function invalidField(field, reason) {
    throw Object.assign(new Error('备份字段 ' + field + ' ' + reason), { code: 'BACKUP_FIELD_INVALID' })
  }
  for (const field of ['problemPages', 'attachments', 'breakdown']) {
    if (source[field] === undefined) continue
    if (!Array.isArray(source[field])) invalidField(field, '必须是数组')
    source[field].forEach((item, index) => {
      if (!isPlainObject(item)) invalidField(field + '[' + index + ']', '必须是对象')
    })
  }
  let problemDocument
  try {
    problemDocument = normalizeProblemDocument(source.problemDocument)
  } catch (error) {
    invalidField('problemDocument', error.message)
  }
  return {
    title: String(source.title || '导入的工作区').slice(0, 200),
    problemText: String(source.problemText || ''),
    problemSourceKind: String(source.problemSourceKind || ''),
    problemPages: source.problemPages || [],
    problemDocument,
    attachments: source.attachments || [],
    breakdown: source.breakdown || [],
    code: String(source.code || ''),
    overview: String(source.overview || ''),
    thoughtBoard: Object.hasOwn(source, 'thoughtBoard') ? serializeThoughtBoard(source.thoughtBoard) : 'null',
  }
}

function rowsToCsv(headers, rows) {
  const esc = (v) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  const lines = [headers.map(esc).join(',')]
  for (const r of rows) lines.push(headers.map((_, i) => esc(r[i])).join(','))
  return lines.join('\n')
}

function conflict(res) {
  return res.status(409).json({
    ok: false, code: 'WORKSPACE_CONFLICT',
    message: '这道题已在其他页面修改或删除，请重新读取后再操作',
  })
}

export function createWorkspaceRouter(db) {
  const router = Router()

  // 列表（不含正文，轻量）
  router.get('/api/workspaces', (_req, res) => {
    try {
      const rows = db.prepare('SELECT id, title, updated_at FROM workspaces ORDER BY updated_at DESC').all()
      res.json({ ok: true, workspaces: rows.map((r) => ({ id: r.id, title: r.title, updatedAt: r.updated_at })) })
    } catch (e) {
      res.status(500).json({ ok: false, message: `读取失败：${e.message}` })
    }
  })

  // 新建/更新（部分更新：只覆盖 body 中出现的字段，其余保留）
  router.post('/api/workspaces', (req, res) => {
    let writing = false
    try {
      if (req.body !== undefined && !isPlainObject(req.body)) {
        return res.status(400).json({ ok: false, code: 'INVALID_BODY', message: '请求体必须是 JSON 对象' })
      }
      const b = req.body || {}
      let id
      if (b.id === undefined || b.id === '') {
        id = newWorkspaceId()
      } else if (typeof b.id !== 'string' || !b.id.trim() || b.id.length > 128 || /[\x00-\x1f\x7f/\\]/.test(b.id)) {
        return res.status(400).json({ ok: false, code: 'INVALID_WORKSPACE_ID', message: '工作区 ID 无效' })
      } else {
        id = b.id
      }
      if (typeof b.breakdown === 'string') {
        let parsedBreakdown
        try { parsedBreakdown = JSON.parse(b.breakdown) } catch { parsedBreakdown = null }
        if (!Array.isArray(parsedBreakdown)) {
          return res.status(400).json({ ok: false, code: 'INVALID_BREAKDOWN', message: 'breakdown JSON 字符串必须是数组' })
        }
      }
      const expected = b.expectedUpdatedAt
      // 旧客户端可省略版本。null 代表只允许首次创建，数值代表读取时的版本。
      if (expected != null && (!Number.isSafeInteger(expected) || expected < 0)) {
        return res.status(400).json({ ok: false, message: '工作区版本无效' })
      }
      db.exec('BEGIN IMMEDIATE')
      writing = true
      const existing = db.prepare('SELECT * FROM workspaces WHERE id = ?').get(id)
      if (expected !== undefined && (expected === null ? existing : existing?.updated_at !== expected)) {
        db.exec('ROLLBACK')
        writing = false
        return conflict(res)
      }
      const now = Math.max(Date.now(), (existing?.updated_at ?? 0) + 1)
      const has = (k) => Object.prototype.hasOwnProperty.call(b, k)
      const merged = {
        title: has('title') ? String(b.title ?? '') : (existing?.title ?? ''),
        problem_text: has('problemText') ? String(b.problemText ?? '') : (existing?.problem_text ?? ''),
        problem_source_kind: has('problemSourceKind') ? String(b.problemSourceKind ?? '') : (existing?.problem_source_kind ?? ''),
        problem_document: has('problemDocument') ? JSON.stringify(normalizeProblemDocument(b.problemDocument)) : (existing?.problem_document ?? 'null'),
        problem_pages: has('problemPages')
          ? JSON.stringify(Array.isArray(b.problemPages) ? b.problemPages : [])
          : (existing?.problem_pages ?? '[]'),
        attachments: has('attachments') ? JSON.stringify(Array.isArray(b.attachments) ? b.attachments : []) : (existing?.attachments ?? '[]'),
        breakdown: has('breakdown')
          ? (typeof b.breakdown === 'string' ? b.breakdown : JSON.stringify(Array.isArray(b.breakdown) ? b.breakdown : []))
          : (existing?.breakdown ?? '[]'),
        code: has('code') ? String(b.code ?? '') : (existing?.code ?? ''),
        overview: has('overview') ? String(b.overview ?? '') : (existing?.overview ?? ''),
        thought_board: has('thoughtBoard') ? serializeThoughtBoard(b.thoughtBoard) : (existing?.thought_board ?? 'null'),
      }
      const createdAt = existing ? existing.created_at : now
      db.prepare(`
        INSERT INTO workspaces (id, title, problem_text, problem_source_kind, problem_pages, attachments, breakdown, code, overview, created_at, updated_at, problem_document, thought_board)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title=excluded.title, problem_text=excluded.problem_text, problem_source_kind=excluded.problem_source_kind, problem_pages=excluded.problem_pages,
          attachments=excluded.attachments, breakdown=excluded.breakdown,
          code=excluded.code, overview=excluded.overview, updated_at=excluded.updated_at, problem_document=excluded.problem_document,
          thought_board=excluded.thought_board
      `).run(id, merged.title, merged.problem_text, merged.problem_source_kind, merged.problem_pages, merged.attachments, merged.breakdown, merged.code, merged.overview, createdAt, now, merged.problem_document, merged.thought_board)
      db.exec('COMMIT')
      writing = false
      res.json(expected === undefined ? { ok: true, id } : { ok: true, id, updatedAt: now })
    } catch (e) {
      if (writing) {
        try { db.exec('ROLLBACK') } catch { /* ignore */ }
      }
      respondWithWorkspaceError(res, e, `保存失败：${e.message}`)
    }
  })

  // 读取单个
  router.get('/api/workspaces/:id', (req, res) => {
    try {
      const row = db.prepare('SELECT * FROM workspaces WHERE id = ?').get(req.params.id)
      if (!row) return res.status(404).json({ ok: false, message: '工作区不存在' })
      res.json({ ok: true, workspace: workspaceFromRow(row) })
    } catch (e) {
      res.status(500).json({ ok: false, message: `读取失败：${e.message}` })
    }
  })

  // 导出单个工作区：仅含业务数据，不包含浏览器内的 API Key、模型设置或会话偏好。
  router.get('/api/workspaces/:id/backup', (req, res) => {
    try {
      const row = db.prepare('SELECT * FROM workspaces WHERE id = ?').get(req.params.id)
      if (!row) return res.status(404).json({ ok: false, message: '工作区不存在' })
      const workspace = workspaceFromRow(row)
      res.setHeader('Content-Disposition', `attachment; filename="mmg-workspace-${encodeURIComponent(row.id)}.json"`)
      res.json({
        format: WORKSPACE_BACKUP_FORMAT,
        schemaVersion: WORKSPACE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        workspace,
      })
    } catch (e) {
      res.status(500).json({ ok: false, message: `导出失败：${e.message}` })
    }
  })

  // 安全导入：校验完整备份后始终创建新工作区，不覆盖现有 ID。
  router.post('/api/workspaces/import', (req, res) => {
    try {
      const data = validateBackup(req.body?.backup)
      const id = newWorkspaceId()
      const now = Date.now()
      db.prepare(`
        INSERT INTO workspaces (id, title, problem_text, problem_source_kind, problem_pages, attachments, breakdown, code, overview, created_at, updated_at, problem_document, thought_board)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        data.title,
        data.problemText,
        data.problemSourceKind,
        JSON.stringify(data.problemPages),
        JSON.stringify(data.attachments),
        JSON.stringify(data.breakdown),
        data.code,
        data.overview,
        now,
        now,
        JSON.stringify(data.problemDocument),
        data.thoughtBoard,
      )
      const row = db.prepare('SELECT * FROM workspaces WHERE id = ?').get(id)
      res.status(201).json({ ok: true, id, schemaVersion: WORKSPACE_SCHEMA_VERSION, workspace: workspaceFromRow(row) })
    } catch (e) {
      respondWithWorkspaceError(res, e, `导入失败：${e.message}`)
    }
  })

  // 删除
  router.delete('/api/workspaces/:id', (req, res) => {
    try {
      const match = req.get('If-Match')
      if (match === undefined) {
        db.prepare('DELETE FROM workspaces WHERE id = ?').run(req.params.id)
      } else {
        const version = /^"(\d+)"$/.exec(match)
        if (!version || !Number.isSafeInteger(Number(version[1]))) {
          return res.status(400).json({ ok: false, message: '工作区版本无效' })
        }
        const result = db.prepare('DELETE FROM workspaces WHERE id = ? AND updated_at = ?')
          .run(req.params.id, Number(version[1]))
        if (!result.changes) return conflict(res)
      }
      res.json({ ok: true })
    } catch (e) {
      res.status(500).json({ ok: false, message: `删除失败：${e.message}` })
    }
  })

  // GET /api/workspaces/:id/attachments/:idx/data.csv —— 附件表数据转 CSV（编程台注入用）
  router.get('/api/workspaces/:id/attachments/:idx/data.csv', (req, res) => {
    try {
      if (!/^\d+$/.test(req.params.idx)) return res.status(400).json({ ok: false, message: '附件索引无效' })
      const idx = Number(req.params.idx)
      const row = db.prepare('SELECT attachments FROM workspaces WHERE id = ?').get(req.params.id)
      if (!row) return res.status(404).json({ ok: false, message: '工作区不存在' })
      const attachments = parseJsonField(row.attachments)
      const att = attachments[idx]
      if (!att || att.type !== 'table') return res.status(404).json({ ok: false, message: '附件不存在或非表格' })
      const csv = rowsToCsv(att.headers || [], att.rows || [])
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="data-${idx}.csv"`)
      res.send('\uFEFF' + csv) // BOM 兼容 Excel
    } catch (e) {
      res.status(500).json({ ok: false, message: `导出失败：${e.message}` })
    }
  })

  // GET /api/workspaces/:id/attachments/:idx/data.json —— 结构化 JSON（前端/Pyodide 直用）
  router.get('/api/workspaces/:id/attachments/:idx/data.json', (req, res) => {
    try {
      if (!/^\d+$/.test(req.params.idx)) return res.status(400).json({ ok: false, message: '附件索引无效' })
      const idx = Number(req.params.idx)
      const row = db.prepare('SELECT attachments FROM workspaces WHERE id = ?').get(req.params.id)
      if (!row) return res.status(404).json({ ok: false, message: '工作区不存在' })
      const attachments = parseJsonField(row.attachments)
      const att = attachments[idx]
      if (!att || att.type !== 'table') return res.status(404).json({ ok: false, message: '附件不存在或非表格' })
      res.json({ ok: true, name: att.name, headers: att.headers || [], rows: att.rows || [] })
    } catch (e) {
      res.status(500).json({ ok: false, message: `导出失败：${e.message}` })
    }
  })

  return router
}
