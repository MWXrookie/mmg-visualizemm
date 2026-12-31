/**
 * 知识库（RAG）模块 v3 —— 三源结构
 *
 * 方法选择、概念解释、论文依据按查询意图调整排序。管理文档、清单和二手报告不作论文。
 *
 * embedding：
 *   - 优先读取 server/.env.local 的千问 text-embedding-v3（语义检索）
 *   - 无 key / 失败时降级本地 n-gram 哈希向量（离线可用）
 *
 * 缓存：data/knowledge_cache.json（含 type 标签，指纹变化时重建）
 */
import { createHash } from 'node:crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { requestUpstream, responseText } from './upstream.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PAPER_DIR = path.join(__dirname, '..', 'docs', '07-论文库')
const DATA_DIR = process.env.MMG_DATA_DIR
  ? path.resolve(process.env.MMG_DATA_DIR)
  : path.join(__dirname, '..', 'data')
const CACHE_FILE = path.join(DATA_DIR, 'knowledge_cache.json')
const ENV_FILE = path.join(__dirname, '.env.local')
const FORCE_LOCAL_EMBEDDING = process.env.MMG_FORCE_LOCAL_EMBEDDING === '1'

/* ---------- 读取本地 embedding 配置（不硬编码 key） ---------- */
function loadLocalConfig() {
  const cfg = { baseUrl: '', apiKey: '', embedModel: '', proxyUrl: '' }
  try {
    if (fs.existsSync(ENV_FILE)) {
      // 用 /\r?\n/ 兼容 CRLF/LF；正则容忍行尾 \r（最后一行常无换行符）
      for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^([A-Z_]+)=(.*?)\r?$/)
        if (m) cfg[m[1]] = m[2].trim()
      }
    }
  } catch { /* ignore */ }
  // 字段映射：EMBED_API_KEY → apiKey, EMBED_MODEL → embedModel, EMBED_BASE_URL → baseUrl
  // 代理也支持放在 server/.env.local，适合统一部署配置。
  return {
    baseUrl: cfg.EMBED_BASE_URL || cfg.baseUrl || '',
    apiKey: cfg.EMBED_API_KEY || cfg.apiKey || '',
    embedModel: cfg.EMBED_MODEL || cfg.embedModel || '',
    proxyUrl: cfg.HTTPS_PROXY || cfg.HTTP_PROXY || cfg.ALL_PROXY || cfg.proxyUrl || '',
  }
}
const localCfg = FORCE_LOCAL_EMBEDDING ? {} : loadLocalConfig()

/* ---------- 切块 ---------- */

/** 从 Markdown 文本中按标题切块。返回 [{file, section, text}] */
function splitChunks(text, file) {
  const lines = text.split('\n')
  const chunks = []
  let current = { file, section: '开头', lines: [] }
  const push = () => {
    const body = current.lines.join('\n').trim()
    if (body.length >= 40) chunks.push({ file, section: current.section, text: body })
    current = { file, section: current.section, lines: [] }
  }
  for (const line of lines) {
    const h = line.match(/^(#{2,4})\s+(.+)$/)
    if (h) {
      push()
      current.section = h[2].trim().slice(0, 60)
    } else {
      current.lines.push(line)
    }
    if (current.lines.join('\n').length > 700 && current.lines.length > 6) {
      push()
    }
  }
  push()
  return chunks.filter((c) => c.text.length > 40)
}

/** 判断文件属于哪个数据源 */
function sourceType(file) {
  if (/^方法库-/.test(file)) return 'method'
  if (/^知识卡片库-/.test(file)) return 'card'
  if (/^\d{4}-[A-Z]题-优秀论文-/.test(file)) return 'paper'
  return null
}

// Retain page provenance even when the relevant paragraph straddles a page break.
function paperChunks(text, file) {
  const pages = [...text.matchAll(/^## Page (\d+)\s*$/gm)]
  if (!pages.length) return splitChunks(text, file)
  const spans = []
  let body = ''
  for (const [i, page] of pages.entries()) {
    const content = text.slice(page.index + page[0].length, pages[i+1]?.index).trim()
    if (!content) continue
    spans.push({ start: body.length, page: page[1] })
    body += content + '\n'
  }
  const chunks = []
  const pageOf = offset => spans.findLast(span => span.start <= offset).page
  for (let start = 0; start < body.length; start += 840) {
    const end = Math.min(start + 1080, body.length)
    const first = pageOf(start), last = pageOf(end - 1)
    const section = '第 ' + first + (last === first ? '' : '–' + last) + ' 页'
    const excerpt = body.slice(start, end).trim()
    if (excerpt.length >= 40) chunks.push({file, section, text:excerpt})
    if (end === body.length) break
  }
  return chunks
}

/** 扫描知识库，返回全部 chunks（带 type 标签） */
export function loadAllChunks() {
  if (!fs.existsSync(PAPER_DIR)) return []
  const files = fs.readdirSync(PAPER_DIR).filter(f => f.endsWith('.md') && sourceType(f)).sort()
  const chunks = []
  for (const f of files) {
    const raw = fs.readFileSync(path.join(PAPER_DIR, f), 'utf8')
    let text = raw.replace(/\r\n?/g, '\n')
      // 只识别文件开头的元数据。正文分隔线之间可能是一整张知识卡。
      .replace(/^\uFEFF?---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$)/, '')
      .replace(/```[\s\S]*?```/g, (m) => m.slice(0, 120))
    // 论文全文才截断参考文献区；方法库/卡片库保留全文（结构化内容都有用）
    const type = sourceType(f)
    if (type === 'paper') {
      text = text.split(/\n\s*(?:十?[一二三四五六七八九]、)?参考文献\s*\n/)[0]
      text = text.replace(/^版权归全国大学生数学建模竞赛所有.*$/gm, '')
      for (const c of paperChunks(text, f)) chunks.push({...c, type})
      continue
    }
    for (const c of splitChunks(text, f)) {
      if (c.section !== '开头') chunks.push({ ...c, type })
    }
  }
  return chunks
}

/* ---------- embedding（千问 API 优先，本地哈希降级） ---------- */

/** 内置 n-gram 哈希向量（无外部服务时的降级方案） */
function localEmbed(text) {
  const dim = 512
  const vec = new Float64Array(dim)
  const norm = (s) => {
    let h = 2166136261
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return h >>> 0
  }
  const grams = new Set()
  const clean = text.toLowerCase().replace(/\s+/g, '')
  for (let i = 0; i < clean.length - 1; i++) {
    const g = clean.slice(i, i + 2)
    if (/[\u4e00-\u9fffA-Za-z0-9]/.test(g)) grams.add(g)
  }
  for (const w of text.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) || []) grams.add(w)
  for (const g of grams) {
    vec[norm(g) % dim] += 1
  }
  let sum = 0
  for (let i = 0; i < dim; i++) sum += vec[i] * vec[i]
  const len = Math.sqrt(sum) || 1
  for (let i = 0; i < dim; i++) vec[i] /= len
  return Array.from(vec)
}

function embeddingProviders(provider = {}) {
  if (FORCE_LOCAL_EMBEDDING) return []
  return [localCfg, provider].filter(p => p?.baseUrl && p?.apiKey).map(p => ({
    baseUrl: p.baseUrl.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, ''),
    apiKey: p.apiKey, model: p.embedModel || 'text-embedding-v3', proxyUrl: p.proxyUrl || '',
  }))
}

async function remoteVector(text, c) {
  try {
    const res = await requestUpstream({
      url: c.baseUrl + '/embeddings',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.apiKey },
      body: JSON.stringify({ model: c.model, input: text.slice(0, 6000), dimensions: 512 }),
      signal: AbortSignal.timeout(30000), timeout: 30000, proxyUrl: c.proxyUrl,
    })
    if (res.statusCode < 200 || res.statusCode >= 300) {
      res.resume()
      return null
    }
    const vec = JSON.parse(await responseText(res))?.data?.[0]?.embedding
    return validVector(vec) ? vec : null
  } catch { return null }
}

function validVector(vec) {
  return Array.isArray(vec) && vec.length === 512 && vec.every(Number.isFinite)
}

/** 余弦相似度 */
function cosine(a, b) {
  const n = Math.min(a.length, b.length)
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1)
}

/* ---------- 知识库构建与缓存 ---------- */

let kb = null
const builds = new Map()
const cooldown = new Map()
const digest = input => createHash('sha256').update(JSON.stringify(input)).digest('hex')
const modelKey = c => digest(c ? [c.baseUrl, c.model] : ['local-hash'])
let corpus
function currentCorpus() {
  if (!corpus) {
    const chunks = loadAllChunks()
    corpus = { chunks, hash: digest(chunks) }
  }
  return corpus
}

function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'))
  } catch { /* ignore */ }
  return null
}

function saveCache(data) {
  const tmpFile = `${CACHE_FILE}.${process.pid}.${Date.now()}.tmp`
  try {
    const dir = path.dirname(CACHE_FILE)
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(tmpFile, JSON.stringify(data))
    fs.renameSync(tmpFile, CACHE_FILE)
  } catch {
    try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile) } catch { /* ignore */ }
  }
}

// 一个索引只能使用同一模型。部分失败时丢弃半成品，整批切到下一个来源。
async function buildIndex(chunks, fingerprint, candidate) {
  const source = candidate ? 'api' : 'local'
  const cached = loadCache()
  if (cached?.fingerprint === fingerprint && cached.source === source &&
      Array.isArray(cached.vecs) && cached.vecs.length === chunks.length && cached.vecs.every(validVector)) {
    return { chunks, fingerprint, vecs: cached.vecs, source, builtAt: cached.builtAt }
  }
  const vecs = new Array(chunks.length)
  let idx = 0
  let failed = false
  async function worker() {
    while (!failed && idx < chunks.length) {
      const i = idx++
      vecs[i] = candidate ? await remoteVector(chunks[i].text, candidate) : localEmbed(chunks[i].text)
      if (!vecs[i]) failed = true
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  if (failed) return null
  const entry = { fingerprint, vecs, source, builtAt: new Date().toISOString() }
  saveCache(entry)
  return { chunks, ...entry }
}

export async function ensureKnowledgeBase(provider) {
  const { chunks, hash } = currentCorpus()
  if (!chunks.length) return { chunks, vecs: [], source: 'none', builtAt: null }
  for (const candidate of [...embeddingProviders(provider), null]) {
    const model = modelKey(candidate)
    const fingerprint = digest(['v4', hash, model])
    if (kb?.fingerprint === fingerprint) return kb
    // 凭据不参与落盘指纹，同一模型和凭据的并发首查共用一次构建。
    const key = digest([fingerprint, candidate?.apiKey])
    if (cooldown.get(key) > Date.now()) continue
    if (!builds.has(key)) {
      builds.set(key, buildIndex(chunks, fingerprint, candidate).finally(() => builds.delete(key)))
    }
    const built = await builds.get(key)
    if (built) {
      kb = { ...built, model }
      cooldown.delete(key)
      return kb
    }
    // 不支持 embedding 的对话端点不应让每次检索都重复等待超时。
    if (cooldown.size >= 32) cooldown.delete(cooldown.keys().next().value)
    cooldown.set(key, Date.now() + 60_000)
  }
}

function queryTerms(text) {
  const terms = new Set(text.match(/[a-z][a-z0-9-]+/g) || [])
  for (const compound of compact(text).match(/[a-z][值]|[a-z]检验/g) || []) terms.add(compound)
  for (const part of text.match(/[\u4e00-\u9fff]+/g) || []) {
    for (let i = 1; i < part.length; i++) terms.add(part.slice(i - 1, i + 1))
  }
  return [...terms]
}

function searchIntent(query) {
  const contest = query.match(/(20\d{2})\s*[-年]?\s*([a-f])(?:题|\b|[^a-z\d])/i)
  const citation = /论文|获奖|国赛/.test(query)
  const entry = (contest || citation || /^[a-f]\d{3}$/i.test(query.trim())) && query.match(/\b([a-f]\d{3})\b/i)
  const paper = citation || contest || entry
  const concept = /是什么|什么意思|为什么|怎样理解|区别|定义|解释|吗[？?]?$/.test(query)
  const method = /选什么|用什么|怎么选|如何选|适合|方法|建模|如何给/.test(query)
  return {
    type: paper ? 'paper' : concept ? 'card' : method ? 'method' : '',
    contest: contest && contest[1] + '-' + contest[2].toUpperCase() + '题',
    entry: entry ? entry[1].toUpperCase() : null,
  }
}

const compact = text => text.toLowerCase().replace(/\s+/g, '')
const coverage = (text, terms) => terms.reduce((n, term) => n + Number(text.includes(term)), 0)

// 按实际可显示的片段打分。复用分窗和规范化结果，避免每次检索重复扫描长文。
const passageCache = new WeakMap()
function passagesFor(chunk) {
  if (passageCache.has(chunk)) return passageCache.get(chunk)
  const size = chunk.type === 'paper' ? 600 : 900
  const passages = []
  for (let start = 0; ; start += size / 2) {
    const end = Math.min(start + size, chunk.text.length)
    const text = chunk.text.slice(Math.max(0, end - size), end)
    passages.push({ text, normalized: compact(text) })
    if (end === chunk.text.length) break
  }
  passageCache.set(chunk, passages)
  return passages
}

const MAX_QUERY_CHARS = 500

export async function searchKnowledge(query, provider, topK = 4) {
  if (typeof query !== 'string') return []
  const trimmed = query.trim().slice(0, MAX_QUERY_CHARS)
  if (!trimmed) return []
  const safeTopK = Math.max(1, Math.min(Math.trunc(Number(topK)) || 4, 8))
  const intent = searchIntent(trimmed)
  const topic = trimmed.toLowerCase()
    .replace(/20\d{2}\s*[-年]?\s*[a-f]题?|\b[a-f]\d{3}\b|优秀论文|那篇论文|这篇论文|那篇|这篇|论文|获奖/g, ' ')
    .replace(/是什么意思|是什么|为什么|什么|(?:怎么|如何)选(?:择)?|怎么|如何|是否|请问|建模方法|分析方法|方法/g, ' ')
  const terms = queryTerms(topic)
  if (!terms.length && !intent.contest && !intent.entry) return []
  const k = await ensureKnowledgeBase(provider)
  if (k.chunks.length === 0) return []
  const candidate = embeddingProviders(provider).find(c => modelKey(c) === k.model)
  const remote = candidate && await remoteVector(trimmed, candidate)
  const vector = remote || localEmbed(trimmed)
  // 单次查询降级不替换可复用的 API 索引。
  const vecs = k.source === 'api' && !remote
    ? (k.localVecs ??= k.chunks.map(c => localEmbed(c.text))) : k.vecs

  const scored = []
  const n = Math.max(1, terms.length)
  const cleanQuery = compact(trimmed)
  for (const [i, c] of k.chunks.entries()) {
    if (intent.contest && !c.file.startsWith(intent.contest)) continue
    if (intent.entry && !c.file.endsWith('-' + intent.entry + '.md')) continue
    if (intent.type === 'paper' && c.type !== 'paper') continue
    const sim = cosine(vector, vecs[i])
    const title = compact(c.type === 'paper' ? c.file.split('-').at(-1).slice(0, -3) : c.section.replace(/^.*?：/, ''))
    const inTitle = coverage(title, terms)
    const bodyTerms = c.type === 'paper' && inTitle ? terms.filter(t => !title.includes(t)) : terms
    let text, hits = -1, bodyHits = -1
    for (const passage of passagesFor(c)) {
      const count = coverage(passage.normalized, terms)
      const bCount = bodyTerms === terms ? count : coverage(passage.normalized, bodyTerms)
      if (bCount > bodyHits || (bCount === bodyHits && count > hits)) {
        bodyHits = bCount; hits = count; text = passage.text
      }
    }
    const named = inTitle && cleanQuery.includes(title)
    const minHits = Math.min(terms.length, n > 9 ? 3 : 2)
    if (!inTitle && hits < minHits && !(remote && sim > 0.55)) continue
    const prior = intent.type === c.type ? 0.13 : c.type === 'method' ? 0.05 : c.type === 'card' ? 0.04 : 0
    const hitRatio = bodyTerms !== terms && bodyTerms.length
      ? bodyHits / bodyTerms.length
      : Math.max(hits, inTitle) / n
    const score = 0.38 * sim + 0.62 * hitRatio + 0.22 * inTitle / n + (named ? 0.12 : 0) + prior
      + (inTitle && intent.type === c.type ? 0.08 : 0)
    scored.push({...c, text, score})
  }
  if (!scored.length) return []
  scored.sort((a, b) => b.score - a.score)
  const cutoff = Math.max(0, scored[0].score * 0.5)
  return scored.filter(c => c.score >= cutoff).slice(0, safeTopK).map((c) => ({
    file: c.file.replace(/\.md$/, ''),
    type: c.type,
    section: c.section,
    text: c.text,
    score: Number(c.score.toFixed(4)),
  }))
}

/** 知识库统计 */
export function knowledgeStats(index = kb) {
  const { chunks } = currentCorpus()
  const byType = { method: 0, card: 0, paper: 0 }
  for (const c of chunks) byType[c.type] = (byType[c.type] || 0) + 1
  return {
    paperFiles: new Set(chunks.filter(c => c.type === 'paper').map(c => c.file)).size,
    chunkCount: chunks.length,
    byType,
    source: index?.source || '未构建',
    builtAt: index?.builtAt ?? null,
    vecsReady: Boolean(index && index.vecs.length === chunks.length),
    embedConfig: !FORCE_LOCAL_EMBEDDING && localCfg.apiKey ? 'qwen-api' : 'local-hash',
  }
}
