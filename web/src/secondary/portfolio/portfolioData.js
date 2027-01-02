// 中学板块离线学习档案与整学期便携备份中心（纯本机 localStorage + JSON 导入导出 + Markdown / A4 打印）。
// 严格遵循客观记录原则：仅汇总学生自己的阅读足迹、案例进展、参数与修订记录，不打分、不排名、不自动判优。

import { SECONDARY_CARDS, SECONDARY_CARD_IDS } from '../catalog.js'
import {
  SECONDARY_FAVORITES_KEY,
  SECONDARY_LAST_VIEWED_KEY,
  loadLastViewed,
  loadSecondaryFavorites,
  saveLastViewed,
  saveSecondaryFavorites,
} from '../storage.js'
import { CASE_STEPS, SECONDARY_CASES } from '../workbench/cases.js'
import {
  CASE_DRAFT_VERSION,
  caseDraftProgress,
  clearCaseDraft,
  draftKey,
  emptyDraft,
  loadCaseDraft,
  normalizeDraft,
  saveCaseDraft,
} from '../workbench/draft.js'
import { MAX_REVISIONS } from '../workbench/revisions.js'
import {
  MAX_ROWS as EXPLORER_MAX_ROWS,
  MODEL_FAMILY_MAP,
  STORAGE_KEY as EXPLORER_STORAGE_KEY,
  createInitialExplorerState,
  isAllowedDataValue,
  parseStrictFinite,
  sanitizeModelParams,
} from '../explorer/explorerMath.js'
import {
  TEACHER_CHECKLIST_ITEMS,
  TEACHER_CHECKLIST_STORAGE_KEY,
  loadTeacherChecks,
  saveTeacherChecks,
} from '../teacher/teacherChecklist.js'

export const PORTFOLIO_SCHEMA = 'mmg_secondary_portfolio_v1'
export const PORTFOLIO_VERSION = 1
export const PORTFOLIO_META_KEY = 'mmg_secondary_portfolio_meta_v1'
export const MAX_PORTFOLIO_BYTES = 512 * 1024 // 512 KB 上限

const ALLOWED_TOP_KEYS = new Set([
  'schema',
  'version',
  'exportedAt',
  'meta',
  'cards',
  'cases',
  'explorer',
  'teacherChecks',
])

const VALID_CARD_ID_SET = new Set(SECONDARY_CARD_IDS)
const CASE_MAP = new Map(SECONDARY_CASES.map((item) => [item.id, item]))
const CARD_MAP = new Map(SECONDARY_CARDS.map((item) => [item.id, item]))
const VALID_TEACHER_ITEM_SET = new Set(TEACHER_CHECKLIST_ITEMS.map((item) => item.id))
const LEVEL_LABEL = { junior: '初中', senior: '高中' }

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function cleanShortText(value, maxLen = 60) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLen)
}

function cleanLongText(value, maxLen = 4000) {
  if (typeof value !== 'string') return ''
  return value.slice(0, maxLen)
}

function fmtNum(value) {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) > 0 && Math.abs(value) < 0.2) return String(Math.round(value * 1000) / 1000)
  return String(Math.round(value * 100) / 100)
}

export function emptyPortfolioMeta() {
  return { studentName: '', className: '', semester: '' }
}

export function normalizePortfolioMeta(raw) {
  if (!isPlainObject(raw)) return emptyPortfolioMeta()
  return {
    studentName: cleanShortText(raw.studentName, 60),
    className: cleanShortText(raw.className, 60),
    semester: cleanShortText(raw.semester, 60),
  }
}

export function loadPortfolioMeta(storage) {
  try {
    const raw = resolveStorage(storage)?.getItem(PORTFOLIO_META_KEY)
    if (!raw) return emptyPortfolioMeta()
    return normalizePortfolioMeta(JSON.parse(raw))
  } catch {
    return emptyPortfolioMeta()
  }
}

export function savePortfolioMeta(meta, storage) {
  try {
    const store = resolveStorage(storage)
    if (!store) return false
    const clean = normalizePortfolioMeta(meta)
    if (!clean.studentName && !clean.className && !clean.semester) {
      store.removeItem(PORTFOLIO_META_KEY)
    } else {
      store.setItem(PORTFOLIO_META_KEY, JSON.stringify(clean))
    }
    return true
  } catch {
    return false
  }
}

const hasOwnModel = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(MODEL_FAMILY_MAP, id)

// 规范化探索工坊存储对象；仅保留白名单字段与合法数值行。
function normalizeExplorerPayload(raw) {
  if (!isPlainObject(raw) || !Array.isArray(raw.rows) || raw.rows.length === 0) return null
  const cleanRows = []
  for (let idx = 0; idx < raw.rows.length && cleanRows.length < EXPLORER_MAX_ROWS; idx++) {
    const r = raw.rows[idx]
    if (!isPlainObject(r)) continue
    const x = parseStrictFinite(r.x)
    const y = parseStrictFinite(r.y)
    if (!isAllowedDataValue(x) || !isAllowedDataValue(y)) continue
    const idRaw = typeof r.id === 'string' ? r.id : (typeof r.id === 'number' && Number.isFinite(r.id) ? String(r.id) : '')
    cleanRows.push({
      id: cleanShortText(idRaw, 32) || `r${idx + 1}`,
      x,
      y,
      holdout: Boolean(r.holdout),
    })
  }
  if (cleanRows.length === 0) return null

  const fallback = createInitialExplorerState('temperature')
  const activeModels = Array.isArray(raw.activeModels)
    ? [...new Set(raw.activeModels.filter(hasOwnModel))]
    : []
  const modelParams = sanitizeModelParams(raw.modelParams, fallback.modelParams)
  const parsedQueryX = parseStrictFinite(raw.queryX)
  const queryX = isAllowedDataValue(parsedQueryX) ? parsedQueryX : cleanRows[cleanRows.length - 1].x

  return {
    version: 1,
    datasetId: cleanShortText(raw.datasetId, 40) || 'custom',
    datasetTitle: cleanShortText(raw.datasetTitle, 80) || '自定义小数据',
    isBuiltIn: Boolean(raw.isBuiltIn),
    xLabel: cleanShortText(raw.xLabel, 40) || 'x',
    yLabel: cleanShortText(raw.yLabel, 40) || 'y',
    rows: cleanRows,
    activeModels: activeModels.length ? activeModels : ['linear'],
    modelParams,
    queryX,
    studentNote: cleanLongText(raw.studentNote, 4000),
  }
}

function readRawExplorer(storage) {
  try {
    const raw = resolveStorage(storage)?.getItem(EXPLORER_STORAGE_KEY)
    if (!raw) return null
    return normalizeExplorerPayload(JSON.parse(raw))
  } catch {
    return null
  }
}

function normalizeTeacherChecksPayload(raw) {
  if (!isPlainObject(raw)) return {}
  const out = {}
  for (const [caseId, value] of Object.entries(raw)) {
    if (!CASE_MAP.has(caseId) || !isPlainObject(value)) continue
    const clean = {}
    for (const [itemId, checked] of Object.entries(value)) {
      if (VALID_TEACHER_ITEM_SET.has(itemId) && checked === true) clean[itemId] = true
    }
    if (Object.keys(clean).length > 0) out[caseId] = clean
  }
  return out
}

function draftHasContent(caseData, draft) {
  if (!draft) return false
  const initial = emptyDraft(caseData)
  const textKeys = [
    'problem',
    'variableNotes',
    'model',
    'modelReason',
    'assumptions',
    'validity',
    'evidence',
    'conclusion',
    'manualCalculation',
    'revisionNote',
  ]
  const hasText = textKeys.some((k) => typeof draft[k] === 'string' && draft[k].trim().length > 0)
  const changedParams = caseData.controls.some((c) => draft.params?.[c.id] !== initial.params[c.id])
  return Boolean(
    draft.step > 0 ||
      hasText ||
      changedParams ||
      draft.known?.length > 0 ||
      draft.variables?.length > 0 ||
      draft.baseline ||
      draft.revisions?.length > 0 ||
      draft.checksSeen?.length > 0
  )
}

export function evaluateCaseSteps(caseData, draft) {
  if (!draft) return [false, false, false, false, false]
  const initial = emptyDraft(caseData)
  const step1 = Boolean(
    draft.problem?.trim() ||
      draft.known?.length > 0 ||
      draft.variables?.length > 0 ||
      draft.variableNotes?.trim()
  )
  const step2 = Boolean(
    draft.model?.trim() ||
      draft.modelReason?.trim() ||
      draft.manualCalculation?.trim()
  )
  const changedParams = caseData.controls.some((c) => draft.params?.[c.id] !== initial.params[c.id])
  const step3 = Boolean(changedParams || draft.baseline || draft.step >= 2)
  const step4 = Boolean(draft.assumptions?.trim() || draft.validity?.trim())
  const step5 = Boolean(
    draft.checksSeen?.length > 0 ||
      draft.evidence?.trim() ||
      draft.conclusion?.trim()
  )
  return [step1, step2, step3, step4, step5]
}

// 导出当前本机全部中学板块学习记录为版本化快照（不修改原有 localStorage 格式）。
export function exportPortfolioSnapshot(storage) {
  const store = resolveStorage(storage)
  const rawFavs = loadSecondaryFavorites(store)
  const favorites = [...new Set(rawFavs.filter((id) => VALID_CARD_ID_SET.has(id)))]
  const rawLast = loadLastViewed(store)
  const lastViewed = rawLast && VALID_CARD_ID_SET.has(rawLast) ? rawLast : null

  const cases = {}
  for (const caseData of SECONDARY_CASES) {
    const progress = caseDraftProgress(caseData, store)
    if (!progress) continue
    const draft = loadCaseDraft(caseData, store)
    if (draftHasContent(caseData, draft)) {
      cases[caseData.id] = { ...draft, version: CASE_DRAFT_VERSION }
    }
  }

  const explorer = readRawExplorer(store)
  const teacherChecks = normalizeTeacherChecksPayload(loadTeacherChecks(store))
  const meta = loadPortfolioMeta(store)

  return {
    schema: PORTFOLIO_SCHEMA,
    version: PORTFOLIO_VERSION,
    exportedAt: new Date().toISOString(),
    meta,
    cards: {
      favorites,
      lastViewed,
    },
    cases,
    explorer,
    teacherChecks,
  }
}

// 严格校验并规范化外部导入的学习包（白名单字段、大小限制、未知键安全忽略、畸形内容清晰拒绝）。
export function validatePortfolioPayload(raw) {
  let parsed = raw
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return { ok: false, error: '导入内容为空，请先选择 .json 文件或粘贴学习包 JSON。' }
    const byteLength = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(trimmed).length : trimmed.length * 2
    if (byteLength > MAX_PORTFOLIO_BYTES) {
      return { ok: false, error: '学习包体积超过 512 KB 上限，已拒绝导入。' }
    }
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      return { ok: false, error: 'JSON 格式有误，无法解析，请确认文件未被截断或改坏。' }
    }
  } else if (isPlainObject(raw)) {
    let serialized = ''
    try {
      serialized = JSON.stringify(raw)
    } catch {
      return { ok: false, error: '学习包对象包含无法序列化的数据，已拒绝导入。' }
    }
    const byteLength = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(serialized).length : serialized.length * 2
    if (byteLength > MAX_PORTFOLIO_BYTES) {
      return { ok: false, error: '学习包体积超过 512 KB 上限，已拒绝导入。' }
    }
  } else {
    return { ok: false, error: '学习包顶层必须是 JSON 对象。' }
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: '学习包顶层必须是 JSON 对象。' }
  }
  if (parsed.schema !== PORTFOLIO_SCHEMA) {
    return {
      ok: false,
      error: `学习包格式标识不匹配（期望 ${PORTFOLIO_SCHEMA}），请确认这是中学板块导出的学习档案文件。`,
    }
  }
  if (parsed.version !== PORTFOLIO_VERSION) {
    return {
      ok: false,
      error: `不支持的学习包版本（当前仅支持版本 ${PORTFOLIO_VERSION}）。`,
    }
  }

  const warnings = []
  const unknownKeys = Object.keys(parsed).filter((k) => !ALLOWED_TOP_KEYS.has(k))
  if (unknownKeys.length > 0) {
    warnings.push(`已安全忽略 ${unknownKeys.length} 个未知顶层字段。`)
  }

  if (parsed.cards !== undefined && !isPlainObject(parsed.cards)) {
    return { ok: false, error: '字段 cards 格式错误，必须为对象。' }
  }
  if (parsed.cards?.favorites !== undefined && !Array.isArray(parsed.cards.favorites)) {
    return { ok: false, error: '字段 cards.favorites 格式错误，必须为数组。' }
  }
  if (parsed.cards?.lastViewed !== undefined && parsed.cards.lastViewed !== null && typeof parsed.cards.lastViewed !== 'string') {
    return { ok: false, error: '字段 cards.lastViewed 格式错误，必须为字符串或 null。' }
  }
  if (parsed.cases !== undefined && !isPlainObject(parsed.cases)) {
    return { ok: false, error: '字段 cases 格式错误，必须为对象。' }
  }
  if (parsed.explorer !== undefined && parsed.explorer !== null && !isPlainObject(parsed.explorer)) {
    return { ok: false, error: '字段 explorer 格式错误，必须为对象或 null。' }
  }
  if (parsed.teacherChecks !== undefined && !isPlainObject(parsed.teacherChecks)) {
    return { ok: false, error: '字段 teacherChecks 格式错误，必须为对象。' }
  }

  const favorites = Array.isArray(parsed.cards?.favorites)
    ? [...new Set(parsed.cards.favorites.filter((id) => typeof id === 'string' && VALID_CARD_ID_SET.has(id)))]
    : []
  const lastViewed =
    typeof parsed.cards?.lastViewed === 'string' && VALID_CARD_ID_SET.has(parsed.cards.lastViewed)
      ? parsed.cards.lastViewed
      : null

  const cases = {}
  if (isPlainObject(parsed.cases)) {
    for (const [caseId, rawDraft] of Object.entries(parsed.cases)) {
      const caseData = CASE_MAP.get(caseId)
      if (!caseData || !isPlainObject(rawDraft)) continue
      const normalized = normalizeDraft(caseData, rawDraft)
      if (draftHasContent(caseData, normalized)) {
        cases[caseId] = { ...normalized, version: CASE_DRAFT_VERSION }
      }
    }
  }

  const explorer = parsed.explorer ? normalizeExplorerPayload(parsed.explorer) : null
  const teacherChecks = normalizeTeacherChecksPayload(parsed.teacherChecks)
  const meta = normalizePortfolioMeta(parsed.meta)
  const exportedAt =
    typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))
      ? parsed.exportedAt
      : new Date().toISOString()

  return {
    ok: true,
    data: {
      schema: PORTFOLIO_SCHEMA,
      version: PORTFOLIO_VERSION,
      exportedAt,
      meta,
      cards: { favorites, lastViewed },
      cases,
      explorer,
      teacherChecks,
    },
    warnings,
  }
}

function stableDraftKey(caseData, draft) {
  return JSON.stringify(normalizeDraft(caseData, draft))
}

function countTeacherCheckItems(checks) {
  let count = 0
  for (const map of Object.values(checks || {})) {
    if (!isPlainObject(map)) continue
    count += Object.values(map).filter((v) => v === true).length
  }
  return count
}

// 计算导入差异预览：明确列出将新增、更新与仅本机保留的项目数量。
export function computeImportDiff(current, incoming) {
  const curFavSet = new Set(current?.cards?.favorites || [])
  const incFavs = incoming?.cards?.favorites || []
  const favoritesToAdd = incFavs.filter((id) => !curFavSet.has(id))
  const favoritesExisting = incFavs.filter((id) => curFavSet.has(id))
  const favoritesLocalOnly = [...curFavSet].filter((id) => !incFavs.includes(id))

  const curCases = current?.cases || {}
  const incCases = incoming?.cases || {}
  const casesAdded = []
  const casesUpdated = []
  const casesUnchanged = []
  const casesLocalOnly = []
  let revisionsIncoming = 0

  for (const caseData of SECONDARY_CASES) {
    const id = caseData.id
    const cur = curCases[id]
    const inc = incCases[id]
    if (inc) revisionsIncoming += Array.isArray(inc.revisions) ? inc.revisions.length : 0
    if (inc && !cur) {
      casesAdded.push(id)
    } else if (inc && cur) {
      if (stableDraftKey(caseData, cur) === stableDraftKey(caseData, inc)) {
        casesUnchanged.push(id)
      } else {
        casesUpdated.push(id)
      }
    } else if (cur && !inc) {
      casesLocalOnly.push(id)
    }
  }

  const curExp = current?.explorer || null
  const incExp = incoming?.explorer || null
  const explorer = {
    willAdd: Boolean(!curExp && incExp),
    willUpdate: Boolean(curExp && incExp && JSON.stringify(curExp) !== JSON.stringify(incExp)),
    unchanged: Boolean(curExp && incExp && JSON.stringify(curExp) === JSON.stringify(incExp)),
    localOnly: Boolean(curExp && !incExp),
  }

  const curTeacherCount = countTeacherCheckItems(current?.teacherChecks)
  const incTeacherCount = countTeacherCheckItems(incoming?.teacherChecks)

  return {
    cards: {
      favoritesToAdd,
      favoritesExisting,
      favoritesLocalOnly,
      lastViewedIncoming: incoming?.cards?.lastViewed || null,
      lastViewedCurrent: current?.cards?.lastViewed || null,
    },
    cases: {
      added: casesAdded,
      updated: casesUpdated,
      unchanged: casesUnchanged,
      localOnly: casesLocalOnly,
      revisionsIncoming,
    },
    explorer,
    teacherChecks: {
      currentItems: curTeacherCount,
      incomingItems: incTeacherCount,
    },
    summary: {
      addedCount: favoritesToAdd.length + casesAdded.length + (explorer.willAdd ? 1 : 0),
      updatedCount: casesUpdated.length + (explorer.willUpdate ? 1 : 0),
      localKeptInMergeCount: favoritesLocalOnly.length + casesLocalOnly.length + (explorer.localOnly ? 1 : 0),
    },
  }
}

function mergeDrafts(caseData, currentDraft, incomingDraft) {
  const cur = normalizeDraft(caseData, currentDraft)
  const inc = normalizeDraft(caseData, incomingDraft)
  const merged = { ...cur, ...inc }

  // 文本字段：导入包有内容则采用导入包，导入包为空时保留本机已有文本。
  const textKeys = [
    'problem',
    'variableNotes',
    'model',
    'modelReason',
    'manualCalculation',
    'assumptions',
    'validity',
    'evidence',
    'conclusion',
    'revisionNote',
  ]
  for (const key of textKeys) {
    const incVal = typeof inc[key] === 'string' ? inc[key] : ''
    const curVal = typeof cur[key] === 'string' ? cur[key] : ''
    merged[key] = incVal.trim() ? incVal : curVal
  }

  merged.step = Math.max(cur.step || 0, inc.step || 0)
  merged.known = [...new Set([...(cur.known || []), ...(inc.known || [])])]
  merged.variables = [...new Set([...(cur.variables || []), ...(inc.variables || [])])]
  merged.checksSeen = [...new Set([...(cur.checksSeen || []), ...(inc.checksSeen || [])])]
  merged.baseline = inc.baseline || cur.baseline || null

  // 合并修订记录并去重，保留至多 MAX_REVISIONS 条。
  const seen = new Set()
  const combinedRevisions = []
  for (const item of [...(cur.revisions || []), ...(inc.revisions || [])]) {
    const sig = JSON.stringify(item)
    if (seen.has(sig)) continue
    seen.add(sig)
    combinedRevisions.push(item)
    if (combinedRevisions.length >= MAX_REVISIONS) break
  }
  if (combinedRevisions.length > 0) merged.revisions = combinedRevisions
  else delete merged.revisions

  return normalizeDraft(caseData, merged)
}

// 执行导入：支持 'merge'（保留本机未冲突内容）与 'replace'（以导入文件为准）。
export function applyPortfolioImport(incomingRaw, mode = 'merge', storage) {
  if (mode !== 'merge' && mode !== 'replace') {
    return { ok: false, error: '导入模式只能为 merge（合并）或 replace（覆盖）。' }
  }
  const validated = validatePortfolioPayload(incomingRaw)
  if (!validated.ok) return validated

  const store = resolveStorage(storage)
  if (!store) return { ok: false, error: '当前浏览器存储不可用，无法写入学习档案。' }

  const incoming = validated.data
  const current = exportPortfolioSnapshot(store)

  if (mode === 'replace') {
    saveSecondaryFavorites(incoming.cards.favorites, store)
    if (incoming.cards.lastViewed) {
      saveLastViewed(incoming.cards.lastViewed, store)
    } else {
      try { store.removeItem(SECONDARY_LAST_VIEWED_KEY) } catch {}
    }

    for (const caseData of SECONDARY_CASES) {
      const nextDraft = incoming.cases[caseData.id]
      if (nextDraft) saveCaseDraft(caseData, nextDraft, store)
      else clearCaseDraft(caseData, store)
    }

    try {
      if (incoming.explorer) store.setItem(EXPLORER_STORAGE_KEY, JSON.stringify(incoming.explorer))
      else store.removeItem(EXPLORER_STORAGE_KEY)
    } catch {}

    if (Object.keys(incoming.teacherChecks).length > 0) {
      saveTeacherChecks(incoming.teacherChecks, store)
    } else {
      try { store.removeItem(TEACHER_CHECKLIST_STORAGE_KEY) } catch {}
    }

    savePortfolioMeta(incoming.meta, store)
  } else {
    // merge 模式：保留本机未冲突内容
    const mergedFavs = [...new Set([...current.cards.favorites, ...incoming.cards.favorites])]
    saveSecondaryFavorites(mergedFavs, store)
    const nextLastViewed = current.cards.lastViewed || incoming.cards.lastViewed
    if (nextLastViewed) saveLastViewed(nextLastViewed, store)

    for (const caseData of SECONDARY_CASES) {
      const cur = current.cases[caseData.id]
      const inc = incoming.cases[caseData.id]
      if (!inc) continue
      const next = cur ? mergeDrafts(caseData, cur, inc) : inc
      saveCaseDraft(caseData, next, store)
    }

    if (incoming.explorer) {
      try { store.setItem(EXPLORER_STORAGE_KEY, JSON.stringify(incoming.explorer)) } catch {}
    }

    if (Object.keys(incoming.teacherChecks).length > 0) {
      const mergedChecks = { ...current.teacherChecks }
      for (const [caseId, map] of Object.entries(incoming.teacherChecks)) {
        mergedChecks[caseId] = { ...(mergedChecks[caseId] || {}), ...map }
      }
      saveTeacherChecks(mergedChecks, store)
    }

    const mergedMeta = {
      studentName: current.meta.studentName || incoming.meta.studentName,
      className: current.meta.className || incoming.meta.className,
      semester: current.meta.semester || incoming.meta.semester,
    }
    savePortfolioMeta(mergedMeta, store)
  }

  return {
    ok: true,
    mode,
    snapshot: exportPortfolioSnapshot(store),
    warnings: validated.warnings,
  }
}

export function clearAllSecondaryPortfolio(storage) {
  const store = resolveStorage(storage)
  if (!store) return false
  try {
    store.removeItem(SECONDARY_FAVORITES_KEY)
    store.removeItem(SECONDARY_LAST_VIEWED_KEY)
    store.removeItem(EXPLORER_STORAGE_KEY)
    store.removeItem(TEACHER_CHECKLIST_STORAGE_KEY)
    store.removeItem(PORTFOLIO_META_KEY)
    for (const caseData of SECONDARY_CASES) {
      store.removeItem(draftKey(caseData.id))
    }
    return true
  } catch {
    return false
  }
}

// 客观汇总视图模型，供主界面与 A4 打印页复用。
export function summarizePortfolio(snapshot) {
  const favorites = snapshot?.cards?.favorites || []
  const lastViewed = snapshot?.cards?.lastViewed || null
  const touchedCardSet = new Set(favorites)
  if (lastViewed) touchedCardSet.add(lastViewed)

  let casesWithProgressCount = 0
  let casesWithConclusionCount = 0
  let totalRevisionsCount = 0

  const caseRows = SECONDARY_CASES.map((caseData) => {
    const draft = snapshot?.cases?.[caseData.id] || null
    const started = Boolean(draft && draftHasContent(caseData, draft))
    const stepFlags = started ? evaluateCaseSteps(caseData, draft) : [false, false, false, false, false]
    const stepsFilled = stepFlags.filter(Boolean).length
    const hasAssumptions = Boolean(draft?.assumptions?.trim())
    const hasConclusion = Boolean(draft?.conclusion?.trim())
    const revisionCount = Array.isArray(draft?.revisions) ? draft.revisions.length : 0

    if (started) casesWithProgressCount += 1
    if (hasConclusion) casesWithConclusionCount += 1
    totalRevisionsCount += revisionCount

    return {
      id: caseData.id,
      title: caseData.title,
      level: caseData.level,
      levelLabel: LEVEL_LABEL[caseData.level] || caseData.level,
      started,
      stepFlags,
      stepsFilled,
      hasAssumptions,
      hasConclusion,
      revisionCount,
      draft,
      controls: caseData.controls,
      href: '#/secondary/cases/' + caseData.id,
    }
  })

  const exp = snapshot?.explorer || null
  const explorerStatus = exp
    ? {
        started: true,
        datasetTitle: exp.datasetTitle || '自定义小数据',
        rowCount: Array.isArray(exp.rows) ? exp.rows.length : 0,
        holdoutCount: Array.isArray(exp.rows) ? exp.rows.filter((r) => r.holdout).length : 0,
        activeModelCount: Array.isArray(exp.activeModels) ? exp.activeModels.length : 0,
        activeModels: Array.isArray(exp.activeModels) ? exp.activeModels : [],
        hasNote: Boolean(exp.studentNote && exp.studentNote.trim()),
        studentNote: exp.studentNote || '',
      }
    : {
        started: false,
        datasetTitle: '',
        rowCount: 0,
        holdoutCount: 0,
        activeModelCount: 0,
        activeModels: [],
        hasNote: false,
        studentNote: '',
      }

  const cardItems = [...touchedCardSet]
    .map((id) => CARD_MAP.get(id))
    .filter(Boolean)
    .map((card) => ({
      id: card.id,
      title: card.title,
      level: card.level,
      levelLabel: LEVEL_LABEL[card.level] || card.level,
      topic: card.topic,
      isFavorite: favorites.includes(card.id),
      isLastViewed: lastViewed === card.id,
      href: '#/secondary/' + card.id,
    }))

  const teacherChecksCount = countTeacherCheckItems(snapshot?.teacherChecks)

  return {
    totalCards: SECONDARY_CARDS.length,
    cardsViewedCount: touchedCardSet.size,
    cardsBookmarkedCount: favorites.length,
    lastViewedCard: lastViewed ? CARD_MAP.get(lastViewed) || null : null,
    cardItems,
    totalCases: SECONDARY_CASES.length,
    casesWithProgressCount,
    casesWithConclusionCount,
    totalRevisionsCount,
    caseRows,
    explorerStatus,
    teacherChecksCount,
    hasAnyData:
      touchedCardSet.size > 0 ||
      casesWithProgressCount > 0 ||
      explorerStatus.started ||
      teacherChecksCount > 0,
  }
}

// 构建真实、丰富的示例学习档案（涵盖 5 张知识卡、4 个课堂案例含修订记录、以及探索工坊数据），便于一键预览。
export function buildSamplePortfolio() {
  const purchaseCase = CASE_MAP.get('junior-purchase')
  const waterCase = CASE_MAP.get('junior-water')
  const tideCase = CASE_MAP.get('senior-tide')
  const growthCase = CASE_MAP.get('senior-growth')

  const purchaseDraft = normalizeDraft(purchaseCase, {
    version: 1,
    step: 4,
    problem: '全班 40 人秋游计划采购 30 斤水果、预算上限 120 元，比较三家报价在不同采购量下的总价差异与转折点。',
    known: ['people', 'need', 'budget', 'quote-a', 'quote-b', 'quote-c'],
    variables: ['quantity', 'unit-price', 'delivery', 'total', 'budget'],
    variableNotes: '保留采购量、单价、固定配送费和分段阈值；暂不计水果品类损耗差异。',
    model: '甲超市 y=4x；乙果园 y=3x+30；丙批发为分段一次函数（x<=20 时 y=3.6x，x>20 时 y=72+2(x-20)）。',
    modelReason: '三家均按斤线性计价，乙有固定配送费、丙在 20 斤处单价下调，用一次与分段函数可直接求出交点。',
    manualCalculation: 'x=30 斤时：甲 120 元，乙 3×30+30=120 元，丙 72+2×10=92 元。乙与丙在 20 斤内无交点，超过 20 斤后乙每斤仍贵 1 元。',
    params: { quantity: 30, budget: 120 },
    baseline: { quantity: 20, budget: 120 },
    checksSeen: ['delivery-change', 'small-quantity'],
    assumptions: '假设三家水果品质与单斤可食比例一致，且采购过程中单价与配送费不随时间变动。',
    validity: '适用于采购量在 5–50 斤且按单次配送结算的情形；若分批购买需重新计算配送费。',
    evidence: '核对 x=10 斤与 x=30 斤两组算例，并检验「乙果园取消配送费」情形：取消后 30 斤时乙为 90 元，低于丙的 92 元。',
    conclusion: '按现行报价采购 30 斤水果时，三家均未超过 120 元预算，其中丙批发总价 92 元；若只需 10 斤，丙为 36 元、甲为 40 元、乙为 60 元。',
    revisions: [
      {
        note: '初稿仅算了 30 斤单点，未检查 10 斤小批量情形。',
        content: {
          problem: '比较三家报价在 30 斤时的水果总价。',
          known: ['need', 'budget', 'quote-a', 'quote-b', 'quote-c'],
          variables: ['quantity', 'total', 'budget'],
          model: '分别计算三家在 30 斤时的总价。',
          params: { quantity: 30, budget: 120 },
          conclusion: '30 斤时丙批发总价最低，为 92 元。',
        },
      },
      {
        note: '补充 20 斤分界点与乙果园取消配送费的敏感性核对。',
        content: {
          problem: '全班 40 人秋游计划采购 30 斤水果、预算上限 120 元，比较三家报价在不同采购量下的总价差异。',
          known: ['people', 'need', 'budget', 'quote-a', 'quote-b', 'quote-c'],
          variables: ['quantity', 'unit-price', 'delivery', 'total', 'budget'],
          model: '甲 y=4x，乙 y=3x+30，丙分段一次函数。',
          params: { quantity: 30, budget: 120 },
          assumptions: '三家水果品质一致，单次配送结算。',
          conclusion: '现行报价下 30 斤时丙批发为 92 元；若乙取消配送费则乙为 90 元。',
        },
      },
    ],
  })

  const waterDraft = normalizeDraft(waterCase, {
    version: 1,
    step: 4,
    problem: '按三档阶梯水价计算家庭月水费，并分析当月用水量 24 吨时每月节水 4 吨前后的水费与平均单价变化。',
    known: ['tier1', 'tier2', 'tier3', 'months', 'holdout', 'budget'],
    variables: ['usage', 'bill', 'price', 'break', 'saving', 'average'],
    variableNotes: '重点区分「总用水量」与「各阶梯分段水量」，避免把第二阶梯单价误乘全部吨数。',
    model: '分段一次计费函数：0–18 吨按 3 元/吨，18–30 吨部分按 4.5 元/吨，超过 30 吨部分按 6 元/吨。',
    modelReason: '水费单价在 18 吨与 30 吨处发生阶跃变化，必须按区间累计计算。',
    manualCalculation: '24 吨水费 = 18×3 + 6×4.5 = 54 + 27 = 81 元；节水 4 吨至 20 吨后 = 54 + 2×4.5 = 63 元，节省 18 元。',
    params: { usage: 24, saving: 4, budget: 80 },
    checksSeen: ['boundary', 'saving-tier'],
    assumptions: '假设抄表周期为自然月，不计污水处理费阶梯调整或临时水价变动。',
    validity: '适用于单户普通居民月用水量在 0–45 吨范围内的水费核算。',
    evidence: '核对 18 吨分界点（54 元，平均 3 元/吨）以及跨过 18 吨分界点节水时每吨节省金额由 4.5 元降为 3 元。',
    conclusion: '家庭月用水 24 吨时水费 81 元（略高于 80 元参考线）；每月节水 4 吨可降至 63 元，高阶梯区间每节约 1 吨可减少 4.5 元支出。',
    revisions: [
      {
        note: '修正将 24 吨全部按 4.5 元/吨计算的错误，改为按阶梯分段累计。',
        content: {
          problem: '计算家庭 24 吨用水时的月水费。',
          known: ['tier1', 'tier2', 'budget'],
          variables: ['usage', 'bill'],
          model: '阶梯分段函数。',
          params: { usage: 24, saving: 4, budget: 80 },
          conclusion: '按分段计费 24 吨应为 81 元。',
        },
      },
    ],
  })

  const tideDraft = normalizeDraft(tideCase, {
    version: 1,
    step: 4,
    problem: '用周期函数刻画港口 0–24 时潮高变化，检验 16 时与 18 时留出观测点，并核对 19–23 时是否满足潮高低于 2 米。',
    known: ['interval', 'range', 'threshold', 'window', 'holdout'],
    variables: ['time', 'height', 'mean', 'amplitude', 'period', 'peak'],
    variableNotes: '固定 2 小时采样记录，重点观察平均潮高 D、振幅 A、周期 T 与峰值时刻 t0 对曲线相位的影响。',
    model: '余弦周期模型 h(t) = D + A·cos(2π(t - t0)/T)。',
    modelReason: '港口一日出现两次高潮与两次低潮，具有较稳定的半日潮周期特征。',
    params: { mean: 2.2, amplitude: 0.85, period: 12.4, peak: 4, windowStart: 19, windowEnd: 23 },
    checksSeen: ['holdout', 'longer'],
    assumptions: '假设当日天气与气压平稳，忽略风暴潮及浅海地形带来的非对称变形。',
    validity: '仅适用于当日 0–24 时常规潮汐区间，跨多日需考虑农历大小潮振幅变化。',
    evidence: '对比 T=12 小时与 T=12.4 小时在 16 时、18 时留作检验点上的预测减观测残差，T=12.4 小时相位贴合更稳定。',
    conclusion: '在 D=2.2 米、A=0.85 米、T=12.4 小时参数下，19–23 时段内潮高多数处于 2 米以下，但临近边界时刻仍需预留安全余量并关注实时公告。',
    revisions: [
      {
        note: '将周期从 12.0 小时微调至 12.4 小时，对照 16 时与 18 时留出点残差。',
        content: {
          problem: '用周期函数描述港口一天潮高并核对 19–23 时条件。',
          known: ['interval', 'threshold', 'window', 'holdout'],
          variables: ['time', 'height', 'period'],
          model: '余弦周期模型 h(t) = D + A·cos(2π(t - t0)/T)。',
          params: { mean: 2.2, amplitude: 0.8, period: 12, peak: 4, windowStart: 19, windowEnd: 23 },
          assumptions: '忽略天气与风向影响。',
          conclusion: '19–23 时总体处于低潮区。',
        },
      },
    ],
  })

  const growthDraft = normalizeDraft(growthCase, {
    version: 1,
    step: 3,
    problem: '对照线性增长与指数增长模型在 0–6 小时拟合与 8、10 小时留出点上的表现，分析外推至 12 小时及更晚的边界。',
    known: ['interval', 'range', 'start', 'holdout', 'question'],
    variables: ['time', 'reads', 'y0', 'k', 'r'],
    variableNotes: '保留起始阅读量 y0、线性斜率 k 和指数增长率 r，注意校园总人数构成潜在传播上限。',
    model: '线性模型 y=y0+kt 与指数模型 y=y0(1+r)^t 同屏对照。',
    modelReason: '早期转发常呈现近似指数上升，但受受众规模限制，需与线性模型并列观察外推偏差。',
    params: { y0: 120, k: 68, r: 22, forecastAt: 12 },
    checksSeen: ['holdout'],
    assumptions: '假设推送时段内读者活跃度均匀，未发生突发转载或夜间阅读量骤降。',
    validity: '仅适合发布后 10–12 小时以内的短时观察，更长时间需考虑校园受众饱和。',
    evidence: '8 小时与 10 小时留作检验点上，线性模型偏低而高增长率指数模型在 12 小时以后迅速放大。',
    conclusion: '',
  })

  const sampleExplorer = createInitialExplorerState('temperature')
  sampleExplorer.studentNote =
    '前 6 组用于拟合，后 2 组留作检验。线性模型在午后转折处残差明显增大，二次模型能反映升温后回落趋势，但外推至夜间仍需结合实测边界说明。'

  return {
    schema: PORTFOLIO_SCHEMA,
    version: PORTFOLIO_VERSION,
    exportedAt: new Date().toISOString(),
    meta: {
      studentName: '示例同学',
      className: '高一（3）班',
      semester: '2026 秋季学期',
    },
    cards: {
      favorites: ['purchase-graph', 'tiered-pricing', 'water-check', 'tide-cycle', 'growth-compare'],
      lastViewed: 'tide-cycle',
    },
    cases: {
      'junior-purchase': purchaseDraft,
      'junior-water': waterDraft,
      'senior-tide': tideDraft,
      'senior-growth': growthDraft,
    },
    explorer: sampleExplorer,
    teacherChecks: {},
  }
}

// 导出整洁的 Markdown 学期建模档案汇总。
export function buildPortfolioMarkdown(snapshot) {
  const summary = summarizePortfolio(snapshot)
  const meta = normalizePortfolioMeta(snapshot?.meta)
  const lines = ['# 中学数学建模 · 离线学习档案汇总', '']

  if (meta.studentName || meta.className || meta.semester) {
    const metaParts = []
    if (meta.studentName) metaParts.push('姓名：' + meta.studentName)
    if (meta.className) metaParts.push('班级：' + meta.className)
    if (meta.semester) metaParts.push('学期：' + meta.semester)
    lines.push(metaParts.join(' ｜ '))
  }
  lines.push('导出时间：' + (snapshot?.exportedAt || new Date().toISOString()))
  lines.push('')

  lines.push('## 一、学习记录总览')
  lines.push('')
  lines.push(`- 知识卡足迹：${summary.cardsViewedCount} / ${summary.totalCards} 张（已收藏 ${summary.cardsBookmarkedCount} 张）`)
  lines.push(`- 课堂案例进展：${summary.casesWithProgressCount} / ${summary.totalCases} 个（已写结论 ${summary.casesWithConclusionCount} 个）`)
  lines.push(`- 已保存修订版本：${summary.totalRevisionsCount} 条`)
  lines.push(
    summary.explorerStatus.started
      ? `- 小数据探索工坊：已记录《${summary.explorerStatus.datasetTitle}》（${summary.explorerStatus.rowCount} 组数据，${summary.explorerStatus.holdoutCount} 组留作检验，${summary.explorerStatus.activeModelCount} 个对照模型）`
      : '- 小数据探索工坊：尚未保存记录'
  )
  lines.push('')

  lines.push('## 二、收藏与近期阅读知识卡')
  lines.push('')
  if (summary.cardItems.length === 0) {
    lines.push('（尚未收藏或记录最近阅读的知识卡）')
  } else {
    for (const card of summary.cardItems) {
      const tags = [card.levelLabel]
      if (card.isFavorite) tags.push('已收藏')
      if (card.isLastViewed) tags.push('上次阅读')
      lines.push(`- **${card.title}**（${tags.join(' · ')}）`)
    }
  }
  lines.push('')

  lines.push('## 三、课堂案例进展与建模记录')
  lines.push('')
  for (const row of summary.caseRows) {
    lines.push(`### ${row.levelLabel} · ${row.title}`)
    if (!row.started || !row.draft) {
      lines.push('- 状态：尚未开始记录')
      lines.push('')
      continue
    }
    const d = row.draft
    lines.push(`- 环节填写：${row.stepsFilled} / ${CASE_STEPS.length} 个环节 ｜ 修订记录：${row.revisionCount} 条`)
    const paramText = row.controls.map((c) => `${c.label}=${fmtNum(d.params?.[c.id])}${c.unit ? ' ' + c.unit : ''}`).join('，')
    lines.push(`- 当前参数：${paramText}`)
    if (d.problem?.trim()) lines.push(`- 要回答的问题：${d.problem.trim()}`)
    if (d.model?.trim()) lines.push(`- 所选模型：${d.model.trim()}`)
    lines.push(`- 模型假设：${d.assumptions?.trim() || '（未填写）'}`)
    if (d.validity?.trim()) lines.push(`- 适用范围：${d.validity.trim()}`)
    if (d.evidence?.trim()) lines.push(`- 检验依据：${d.evidence.trim()}`)
    lines.push(`- 结论记录：${d.conclusion?.trim() || '（未填写）'}`)
    lines.push('')
  }

  lines.push('## 四、小数据探索工坊记录')
  lines.push('')
  if (!summary.explorerStatus.started) {
    lines.push('（尚未保存探索工坊数据）')
  } else {
    lines.push(`- 数据表：${summary.explorerStatus.datasetTitle}`)
    lines.push(`- 数据行数：${summary.explorerStatus.rowCount} 行（其中 ${summary.explorerStatus.holdoutCount} 行留作检验）`)
    lines.push(`- 观察记录：${summary.explorerStatus.studentNote?.trim() || '（尚未填写）'}`)
  }
  lines.push('')
  return lines.join('\n')
}
