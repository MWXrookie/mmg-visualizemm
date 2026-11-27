import { Router } from 'express'
import path from 'node:path'
import { Readable } from 'node:stream'
import { createRequire } from 'node:module'
import { pdfLayoutLines } from './pdf-layout.js'

// pdf-parse 2.x：导出 { PDFParse } 类（ESM 下用 createRequire 加载）
const require = createRequire(import.meta.url)
const pdfParseMod = require('pdf-parse')
const { PDFParse } = pdfParseMod

// xlsx 流式解析依赖（exceljs 内部模块，绕开 WorkbookReader 的多 sheet 缺陷）
const unzipper = require('unzipper')
const iterateStream = require('exceljs/lib/utils/iterate-stream.js')
const parseSax = require('exceljs/lib/utils/parse-sax.js')
const WorkbookXform = require('exceljs/lib/xlsx/xform/book/workbook-xform.js')
const WorksheetReader = require('exceljs/lib/stream/xlsx/worksheet-reader.js')

const MAX_ROWS = 100 // XLSX 流式解析暂只保留前 100 行
const MAX_CSV_ROWS = 20_000 // CSV 须全量解析；超限明确拒绝，不能静默截断后参与建模
const MAX_CSV_BYTES = 5 * 1024 * 1024 // 防止完整表格放大 SQLite 工作区、备份和浏览器内存占用
const MAX_PDF_PAGES = 40
const MAX_TEXT_CHARS = 20_000

/** 解析 PDF 提取文本（pdf-parse 2.x API；解析完销毁实例，避免连续上传累积 pdfjs 文档对象） */
async function parsePdfText(buffer) {
  const parser = new PDFParse({ data: buffer })
  try {
    const document = await parser.load()
    const info = await parser.getInfo({ parsePageInfo: true }).catch(() => null)
    const result = await parser.getText({ lineEnforce: true, pageJoiner: '\n\n-- page_number of total_number --\n\n' })
    // PDF.js synthetic spaces can swallow column gaps before getText sees them.
    // Use positioned items for the displayed pages; retain original extracted
    // text for existing model/context behavior.
    const layoutPages = []
    for (const page of (result.pages || []).slice(0, MAX_PDF_PAGES)) {
      const documentPage = await document.getPage(page.num)
      const content = await documentPage.getTextContent()
      const lines = pdfLayoutLines(content.items)
      layoutPages.push({ num: page.num, text: lines.map((line) => line.text).join('\n') || String(page.text || '').trim(), lines })
      documentPage.cleanup()
    }
    return {
      text: (result && result.text) || '',
      pages: layoutPages,
      total: Number(result?.total || info?.total || 0),
      info: info?.info || null,
    }
  } finally {
    await parser.destroy().catch(() => {})
  }
}

function looksLikeHeader(row) {
  // 表头通常是短文本且非纯数字；空行不算
  if (!row || row.length === 0) return false
  const nonEmpty = row.filter((c) => c !== null && c !== undefined && String(c).trim() !== '')
  if (nonEmpty.length === 0) return false
  const strCells = nonEmpty.filter((c) => isNaN(Number(c)))
  return strCells.length > 0
}

function normalizeCell(v) {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  if (typeof v === 'object') {
    // exceljs 富文本（如 SiO₂ 下标）、公式结果等
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text ?? '').join('')
    if (v.result !== undefined) return String(v.result)
    if (v.text !== undefined) return String(v.text)
    if (v.hyperlink !== undefined) return String(v.hyperlink)
    return JSON.stringify(v)
  }
  return String(v)
}

/**
 * 解析 xlsx（两遍流式，只读取每个 sheet 前 MAX_ROWS 行做预览）。
 *
 * 为什么不用 exceljs 的 wb.xlsx.load() 或 WorkbookReader：
 * - load() 会把整个工作表（含上万行）全量解析进内存，大文件极慢（10 万行 ≈ 9s）甚至超时；
 * - WorkbookReader 要求 zip 中 workbook.xml 出现在 worksheets 之前，但很多文件（含 exceljs
 *   自己生成的多 sheet 文件）顺序相反，会在解析 worksheet 时崩溃（model 未就绪）。
 *
 * 方案：用 unzipper 直接流式解压 xlsx（zip）：
 * 第一遍：读 xl/workbook.xml 拿 sheet 名/rId；读 xl/sharedStrings.xml 拿共享字符串表；
 * 第二遍：对每个 sheet 的 XML 流，用 exceljs 的 WorksheetReader 按行解析，取前若干行即止。
 * 只解压需要读取的行，内存占用恒定；10 万行大表全程 ≈ 1.5s。
 * 注：流式提前 break 拿不到准确 totalRows，且前端并未使用该字段，故不再返回。
 */
async function parseXlsx(buffer) {
  const sheets = [] // [{ name, headers, rows }]

  /* 第一遍：sheet 元信息 + 共享字符串表 */
  let sheetMeta = [] // [{ id, name }]
  let sharedStrings = null
  {
    const zip = unzipper.Parse({ forceStream: true })
    Readable.from(buffer).pipe(zip)
    for await (const entry of iterateStream(zip)) {
      if (entry.path === 'xl/workbook.xml') {
        const xform = new WorkbookXform()
        await xform.parseStream(iterateStream(entry))
        sheetMeta = (xform.model.sheets || []).map((s) => ({ id: s.id, name: s.name }))
      } else if (entry.path === 'xl/sharedStrings.xml') {
        sharedStrings = []
        for await (const events of parseSax(iterateStream(entry))) {
          for (const { eventType, value } of events) {
            if (eventType === 'opentag' && value.name === 'si') sharedStrings.push(null)
            else if (eventType === 'text') {
              const idx = sharedStrings.length - 1
              const cur = sharedStrings[idx]
              sharedStrings[idx] = cur === null ? value : cur + value
            }
          }
        }
      } else entry.autodrain()
    }
  }

  /* 第二遍：解析每个 sheet 前 MAX_ROWS 行 */
  {
    const zip = unzipper.Parse({ forceStream: true })
    Readable.from(buffer).pipe(zip)
    for await (const entry of iterateStream(zip)) {
      const m = entry.path.match(/xl\/worksheets\/sheet(\d+)[.]xml/)
      if (m) {
        const id = Number(m[1])
        const wsr = new WorksheetReader({
          workbook: {
            sharedStrings,
            styles: { getStyleModel: () => null },
            properties: { model: {} },
          },
          id,
          iterator: iterateStream(entry),
          options: { worksheets: 'emit', hyperlinks: 'ignore', styles: 'ignore' },
        })
        const raw = []
        for await (const row of wsr) {
          if (raw.length >= MAX_ROWS + 5) break // 只取前若干行做预览，其余行丢弃
          raw.push(row.values.slice(1).map(normalizeCell))
        }
        entry.autodrain() // 提前 break 后必须排干 entry，否则 zip 流卡住
        if (raw.length === 0) continue
        // 第一行是表头（含文本）则作为 headers，否则自动列名
        let headers, rows
        if (looksLikeHeader(raw[0])) {
          headers = raw[0].map((h, i) => (String(h).trim() === '' ? `列${i + 1}` : String(h).trim()))
          rows = raw.slice(1).slice(0, MAX_ROWS)
        } else {
          headers = raw[0].map((_, i) => `列${i + 1}`)
          rows = raw.slice(0, MAX_ROWS)
        }
        rows = rows.filter((r) => r.some((c) => c.trim() !== ''))
        const meta = sheetMeta.find((s) => s.id === id)
        sheets.push({ id, name: meta ? meta.name : `Sheet${id}`, headers, rows })
      } else entry.autodrain()
    }
  }

  if (sheets.length === 0) return { ok: false, error: '表格为空' }
  // ZIP 条目顺序不等于用户看到的工作表顺序；按 workbook.xml 中的 sheet 列表恢复顺序。
  const sheetOrder = new Map(sheetMeta.map((sheet, index) => [sheet.id, index]))
  sheets.sort((a, b) => (sheetOrder.get(a.id) ?? Infinity) - (sheetOrder.get(b.id) ?? Infinity))
  const orderedSheets = sheets.map(({ id, ...sheet }) => sheet)
  // 兼容单表：展开第一个 sheet 字段；多表通过 sheets 提供
  return {
    ok: true,
    type: 'table',
    sheets: orderedSheets,
    name: orderedSheets[0].name,
    headers: orderedSheets[0].headers,
    rows: orderedSheets[0].rows,
  }
}

function parseCsv(text) {
  // 剥离 UTF-8 BOM（Excel 导出的 CSV 常带，会导致首列表头出现 \uFEFF）
  text = text.replace(/^\uFEFF/, '')
  if (Buffer.byteLength(text, 'utf8') > MAX_CSV_BYTES) {
    return { ok: false, error: 'CSV 超过 5MB 全量解析上限；请拆分后上传' }
  }
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '')
  if (lines.length === 0) return { ok: false, error: 'CSV 为空' }
  if (lines.length - 1 > MAX_CSV_ROWS) {
    return { ok: false, error: `CSV 超过 ${MAX_CSV_ROWS} 行全量解析上限；请拆分后上传` }
  }
  const split = (line) => {
    // 简单 CSV 拆分（支持引号包裹的逗号与转义引号 ""）
    const out = []
    let cur = ''
    let inQ = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++ }
        else inQ = !inQ
      } else if (ch === ',' && !inQ) { out.push(cur); cur = '' }
      else cur += ch
    }
    out.push(cur)
    return out.map((c) => c.trim())
  }
  const raw = lines.map(split)
  let headers, rows
  if (looksLikeHeader(raw[0])) {
    headers = raw[0].map((h, i) => (h === '' ? `列${i + 1}` : h))
    rows = raw.slice(1)
  } else {
    headers = raw[0].map((_, i) => `列${i + 1}`)
    rows = raw
  }
  if (rows.length > MAX_CSV_ROWS) {
    return { ok: false, error: `CSV 超过 ${MAX_CSV_ROWS} 行全量解析上限；请拆分后上传` }
  }
  return { ok: true, type: 'table', headers, rows, totalRows: rows.length }
}

// Store PDF bytes, never arbitrary URLs or executable HTML data URLs.
export function normalizeProblemDocument(value) {
  if (value == null) return null
  if (typeof value !== 'object' || typeof value.data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(value.data)
    || !Buffer.from(value.data, 'base64').subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
    throw new Error('题干原文件必须是有效的PDF数据')
  }
  return { name: String(value.name || '题干.pdf').slice(0, 200), data: value.data }
}

export const parseRouter = Router()

parseRouter.post('/api/parse', async (req, res) => {
  const { name, data } = req.body || {}
  if (!name || !data) return res.status(400).json({ ok: false, message: '缺少文件名或数据' })
  const ext = path.extname(name).toLowerCase()
  let buf
  try {
    buf = Buffer.from(data, 'base64')
  } catch {
    return res.status(400).json({ ok: false, message: '数据格式错误' })
  }
  try {
    if (ext === '.xls') {
      // ExcelJS 仅支持 .xlsx；旧版 .xls 给出可操作提示而非 500
      return res.status(400).json({ ok: false, message: '暂不支持旧版 .xls 格式：请用 Excel/WPS 将文件「另存为 .xlsx」或转存 CSV 后重试' })
    }
    if (ext === '.xlsx') {
      const r = await parseXlsx(buf)
      if (!r.ok) return res.status(400).json({ ok: false, message: r.error })
      return res.json({ ok: true, ...r, name })
    }
    if (ext === '.csv') {
      const r = parseCsv(buf.toString('utf-8'))
      if (!r.ok) return res.status(400).json({ ok: false, message: r.error })
      return res.json({ ok: true, ...r, name })
    }
    if (ext === '.pdf') {
      const pdf = await parsePdfText(buf)
      const extracted = String(pdf.text || '').trim()
      const text = extracted.replace(/^\s*--\s*\d+\s+of\s+\d+\s*--\s*$/gm, '').trim() ? extracted : ''
      return res.json({
        ok: true,
        type: 'text',
        text: text.slice(0, MAX_TEXT_CHARS),
        name,
        sourceKind: 'pdf',
        pages: Array.isArray(pdf.pages) ? pdf.pages.slice(0, MAX_PDF_PAGES) : [],
        totalPages: pdf.total || (Array.isArray(pdf.pages) ? pdf.pages.length : 0),
        warning: text ? '' : '未提取到文字，可查看PDF原版；扫描件暂不支持OCR，AI尚不能读取其中内容。',
      })
    }
    if (ext === '.txt' || ext === '.md') {
      const text = buf.toString('utf-8').trim()
      return res.json({ ok: true, type: 'text', text: text.slice(0, MAX_TEXT_CHARS), name, sourceKind: 'text' })
    }
    return res.status(400).json({ ok: false, message: `暂不支持 ${ext} 格式（支持 xlsx/csv/pdf/txt）` })
  } catch (e) {
    console.error('[parse] error', e)
    res.status(500).json({ ok: false, message: `解析失败：${e.message}` })
  }
})

// Render one requested page from original bytes, independent of text/table extraction.
parseRouter.post('/api/pdf-preview', async (req, res) => {
  let parser
  try {
    const source = normalizeProblemDocument(req.body?.document)
    if (!source) return res.status(400).json({ ok: false, message: '缺少PDF原文件' })
    const page = Number(req.body?.page || 1)
    if (!Number.isInteger(page) || page < 1) return res.status(400).json({ ok: false, message: '页码无效' })
    parser = new PDFParse({ data: Buffer.from(source.data, 'base64') })
    const result = await parser.getScreenshot({ partial: [page], desiredWidth: 1400, imageDataUrl: true, imageBuffer: false })
    const rendered = result.pages[0]
    if (!rendered) return res.status(400).json({ ok: false, message: '页码超出原文件范围' })
    res.json({ ok: true, total: result.total, page, image: rendered.dataUrl })
  } catch (e) {
    res.status(400).json({ ok: false, message: `原版预览失败：${e.message}` })
  } finally { await parser?.destroy().catch(() => {}) }
})
