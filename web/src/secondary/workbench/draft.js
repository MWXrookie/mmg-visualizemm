// 课堂案例草稿：只存在本机 localStorage，存储不可用时安全退化（读取返回空草稿，写入返回 false）。
import { CASE_STEPS, initialParams } from './cases.js'
import { MAX_REVISIONS, contentSnapshot, reviewChanges, revisionEntries, upstreamSnapshot } from './revisions.js'

export const CASE_DRAFT_PREFIX = 'mmg_secondary_case_draft_v1:'
export const CASE_DRAFT_VERSION = 1

export function draftKey(caseId) {
  return CASE_DRAFT_PREFIX + caseId
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function emptyDraft(caseData) {
  return {
    version: CASE_DRAFT_VERSION,
    step: 0,
    problem: '',
    known: [],
    variables: [],
    variableNotes: '',
    model: '',
    modelReason: '',
    params: initialParams(caseData),
    baseline: null,
    checksSeen: [],
    assumptions: '',
    validity: '',
    evidence: '',
    conclusion: '',
  }
}

const TEXT_FIELDS = ['problem', 'variableNotes', 'model', 'modelReason', 'assumptions', 'validity', 'evidence', 'conclusion']

// 只接受结构正确的字段，其余回到默认值，避免损坏的记录让页面出错。
export function normalizeDraft(caseData, raw) {
  const draft = emptyDraft(caseData)
  if (!raw || typeof raw !== 'object') return draft
  for (const field of TEXT_FIELDS) if (typeof raw[field] === 'string') draft[field] = raw[field]
  if (Number.isInteger(raw.step) && raw.step >= 0 && raw.step < CASE_STEPS.length) draft.step = raw.step
  const knownIds = caseData.facts.map((item) => item.id)
  const variableIds = caseData.variables.map((item) => item.id)
  const checkIds = caseData.checks.map((item) => item.id)
  if (Array.isArray(raw.known)) draft.known = raw.known.filter((id) => knownIds.includes(id))
  if (Array.isArray(raw.variables)) draft.variables = raw.variables.filter((id) => variableIds.includes(id))
  if (Array.isArray(raw.checksSeen)) draft.checksSeen = raw.checksSeen.filter((id) => checkIds.includes(id))
  if (raw.params && typeof raw.params === 'object') {
    for (const control of caseData.controls) {
      const value = raw.params[control.id]
      if (Number.isFinite(value) && value >= control.min && value <= control.max) draft.params[control.id] = value
    }
  }
  if (typeof raw.manualCalculation === 'string') draft.manualCalculation = raw.manualCalculation
  if (raw.baseline && typeof raw.baseline === 'object') {
    const baseline = {}
    let valid = true
    for (const control of caseData.controls) {
      const value = raw.baseline[control.id]
      if (!Number.isFinite(value) || value < control.min || value > control.max) valid = false
      baseline[control.id] = value
    }
    if (valid) draft.baseline = { ...draft.params, ...baseline }
  }
  if (Array.isArray(raw.revisions) || raw.reviewBasis || raw.revisionNote) normalizeRevisionFields(caseData, raw, draft)
  return draft
}

// 新增字段均为可选；旧草稿仍按原结构读取。
function normalizeRevisionFields(caseData, raw, draft) {
  if (Array.isArray(raw.revisions)) {
    draft.revisions = raw.revisions
      .filter((item) => item && typeof item === 'object' && item.content && typeof item.content === 'object' && !Array.isArray(item.content))
      .slice(0, MAX_REVISIONS)
      .map((item) => ({
        content: contentSnapshot(normalizeDraft(caseData, { ...item.content, revisions: [], reviewBasis: null, revisionNote: '' })),
        note: typeof item.note === 'string' ? item.note : '',
      }))
    if (!draft.revisions.length) delete draft.revisions
  }
  if (typeof raw.revisionNote === 'string' && raw.revisionNote) draft.revisionNote = raw.revisionNote
  if (raw.reviewBasis && typeof raw.reviewBasis === 'object' && !Array.isArray(raw.reviewBasis)) {
    draft.reviewBasis = upstreamSnapshot(normalizeDraft(caseData, { ...raw.reviewBasis, revisions: [], reviewBasis: null, revisionNote: '' }))
  }
}

export function loadCaseDraft(caseData, storage) {
  try {
    const text = resolveStorage(storage)?.getItem(draftKey(caseData.id))
    return normalizeDraft(caseData, text ? JSON.parse(text) : null)
  } catch {
    return emptyDraft(caseData)
  }
}

export function saveCaseDraft(caseData, draft, storage) {
  try {
    const store = resolveStorage(storage)
    if (!store) return false
    store.setItem(draftKey(caseData.id), JSON.stringify({ ...draft, version: CASE_DRAFT_VERSION }))
    return true
  } catch {
    return false
  }
}


// 用于检测其他标签页对同一案例草稿的修改。环节不同不算内容冲突。
export function readStoredCaseDraft(caseData) {
  try {
    const store = resolveStorage()
    if (!store) return { available: false, raw: null }
    return { available: true, raw: store.getItem(draftKey(caseData.id)) }
  } catch {
    return { available: false, raw: null }
  }
}

export function parseStoredCaseDraft(caseData, raw) {
  if (raw === null) return emptyDraft(caseData)
  try {
    const value = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    return normalizeDraft(caseData, value)
  } catch {
    return null
  }
}

export function sameCaseContent(caseData, a, b) {
  if (!a || !b) return false
  const content = (draft) => {
    const copy = normalizeDraft(caseData, draft)
    delete copy.step
    return JSON.stringify(copy)
  }
  return content(a) === content(b)
}

export function clearCaseDraft(caseData, storage) {
  try {
    const store = resolveStorage(storage)
    if (!store) return false
    store.removeItem(draftKey(caseData.id))
    return true
  } catch {
    return false
  }
}

// 案例列表只提示学生停留过或填写过的案例；仅打开首页不会显示为续学。
export function caseDraftProgress(caseData, storage) {
  const draft = loadCaseDraft(caseData, storage)
  const initial = emptyDraft(caseData)
  const written = [...TEXT_FIELDS, 'manualCalculation', 'revisionNote'].some((key) => draft[key]?.trim())
  const changedParams = caseData.controls.some((control) => draft.params[control.id] !== initial.params[control.id])
  const started = draft.step > 0 || written || changedParams || draft.known.length > 0 || draft.variables.length > 0
    || draft.baseline || draft.revisions?.length > 0 || draft.checksSeen.length > 0
  if (!started) return null
  return { step: draft.step, revisions: draft.revisions?.length || 0, pendingReview: reviewChanges(caseData, draft).length > 0 }
}

const LEVEL_TEXT = { junior: '初中', senior: '高中' }
const fmt = (value) => (Number.isFinite(value) ? String(Math.abs(value) > 0 && Math.abs(value) < 0.2 ? Math.round(value * 1000) / 1000 : Math.round(value * 100) / 100) : '—')
const orBlank = (text) => (text && text.trim() ? text.trim() : '（未填写）')

function paramLines(caseData, params) {
  return caseData.controls.map((control) => '- ' + control.label + '：' + fmt(params[control.id]) + ' ' + control.unit)
}

function readingLines(caseData, params) {
  const result = caseData.compute(params)
  if (caseData.chart === 'purchase') {
    return result.plans.map((plan) => '- ' + plan.name + '：总价 ' + fmt(plan.cost) + ' 元' + (plan.overBudget ? '（高于预算上限 ' + fmt(params.budget) + ' 元）' : '（不高于预算上限 ' + fmt(params.budget) + ' 元）'))
  }
  if (caseData.chart === 'water') {
    const bill = result.current
    const lines = (bill?.parts || []).map((part) => '- ' + part.name + '（' + part.range + '，每吨 ' + fmt(part.price) + ' 元）：' + fmt(part.amount) + ' 吨，' + fmt(part.cost) + ' 元')
    return [
      '月用水量 ' + fmt(params.usage) + ' 吨：',
      ...lines,
      '- 月水费合计：' + fmt(bill?.total) + ' 元；平均每吨 ' + (bill && bill.average !== null ? fmt(bill.average) : '—') + ' 元',
      '- 每月节约 ' + fmt(params.saving) + ' 吨后：月用水量 ' + fmt(result.savedUsage) + ' 吨，月水费 ' + fmt(result.saved?.total) + ' 元',
      ...result.months.map((row) => '- ' + row.t + ' 月：用水量 ' + fmt(row.h) + ' 吨，月水费 ' + fmt(row.total) + ' 元' + (row.holdout ? '（留作对照）' : '')),
    ]
  }
  if (caseData.chart === 'commute') {
    const optLines = result.options.map((opt) => '- ' + opt.name + '：步行/准备 ' + fmt(opt.walk) + ' 分钟 + 候车 ' + fmt(opt.wait) + ' 分钟 + 骑/乘 ' + fmt(opt.ride) + ' 分钟 = 总耗时 ' + fmt(opt.total) + ' 分钟' + (opt.overDeadline ? '（超出时限 ' + fmt(opt.total - params.deadline) + ' 分钟）' : '（不高于时限 ' + fmt(params.deadline) + ' 分钟）'))
    const interText = result.intersections.length
      ? result.intersections.map((pt) => pt.label + ' ' + fmt(pt.distance) + ' 公里（' + fmt(pt.time) + ' 分钟）').join('；')
      : '0–8 公里内无交点'
    return [
      '家校距离 ' + fmt(params.distance) + ' 公里，公交候车 ' + fmt(params.busWait) + ' 分钟，到校时限 ' + fmt(params.deadline) + ' 分钟：',
      ...optLines,
      '- 折线交点：' + interText,
      ...result.records.map((row) => '- 4 公里第 ' + row.t + ' 次早高峰公交：候车 ' + fmt(row.wait) + ' 分钟，记录 ' + fmt(row.h) + ' 分钟，模型预测 ' + fmt(row.predicted) + ' 分钟，预测减记录 ' + fmt(row.diff) + ' 分钟' + (row.holdout ? '（留作对照）' : '')),
    ]
  }
  if (caseData.chart === 'cooling') {
    const lines = result.rows.map((row) => '| ' + row.t + ' | ' + fmt(row.h) + ' | ' + fmt(row.newton) + ' | ' + fmt(row.newtonDiff) + ' | ' + fmt(row.linear) + ' | ' + fmt(row.linearDiff) + ' | ' + (row.holdout ? '留作检验' : '可用于调整参数') + ' |')
    const f = result.forecast
    return [
      '| 时刻（分钟） | 观测（°C） | 牛顿预测（°C） | 牛顿：预测减观测（°C） | 线性预测（°C） | 线性：预测减观测（°C） | 用途 |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      ...lines,
      '',
      '经过 ' + fmt(f.t) + ' 分钟：牛顿冷却模型 ' + fmt(f.newton) + ' °C，线性降温模型 ' + fmt(f.linear) + ' °C。' + (f.linearBelowEnv ? '线性模型预测已低于室温 ' + result.tEnv + ' °C。' : '') + (f.extrapolated ? '这个时刻在已有测温范围之外，属于外推。' : ''),
    ]
  }
  if (caseData.chart === 'growth') {
    const lines = result.rows.map((row) => '| ' + row.t + ' | ' + fmt(row.h) + ' | ' + fmt(row.linear) + ' | ' + fmt(row.linearDiff) + ' | ' + fmt(row.exponential) + ' | ' + fmt(row.exponentialDiff) + ' | ' + (row.holdout ? '留作检验' : '可用于调整参数') + ' |')
    const f = result.forecast
    return [
      '| 时间（小时） | 记录（次） | 线性预测（次） | 线性：预测减观测（次） | 指数预测（次） | 指数：预测减观测（次） | 用途 |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      ...lines,
      '',
      '发布后 ' + fmt(f.t) + ' 小时：线性模型 ' + fmt(f.linear) + ' 次，指数模型 ' + fmt(f.exponential) + ' 次。' + (f.extrapolated ? '这个时刻在已有记录范围之外，属于外推。' : ''),
    ]
  }
  const lines = result.rows.map((row) => '| ' + row.t + ' | ' + fmt(row.h) + ' | ' + fmt(row.predicted) + ' | ' + fmt(row.diff) + ' | ' + (row.holdout ? '留作检验' : '可用于调整参数') + ' |')
  return [
    '| 时刻（时） | 观测（米） | 预测（米） | 预测减观测（米） | 用途 |',
    '| --- | --- | --- | --- | --- |',
    ...lines,
    '',
    '活动时段 ' + fmt(params.windowStart) + '–' + fmt(params.windowEnd) + ' 时，每 0.5 小时取一个点，共 ' + result.windowCount + ' 个点，其中预测潮高低于 ' + fmt(params.threshold) + ' 米的有 ' + result.belowCount + ' 个。',
  ]
}

// 课堂小报告：只汇总学生自己填写的内容和客观读数，不生成结论。
export function buildCaseReport(caseData, draft) {
  const known = caseData.facts.filter((item) => draft.known.includes(item.id))
  const variables = caseData.variables.filter((item) => draft.variables.includes(item.id))
  const checks = caseData.checks.filter((item) => draft.checksSeen.includes(item.id))
  const lines = [
    '# 课堂小报告 · ' + caseData.title,
    '',
    '- 学段：' + (LEVEL_TEXT[caseData.level] || caseData.level),
    '- 数据来源：' + caseData.source,
    '',
    '## 1. 实际问题',
    '',
    '情境：' + caseData.scenario,
    '',
    '要交付的成果：' + caseData.deliverable,
    '',
    '我要回答的问题：' + orBlank(draft.problem),
    '',
    '## 2. 抽象成数学问题',
    '',
    '我选用的已知条件：' + (known.length ? known.map((item) => item.label + ' ' + item.value).join('；') : '（未勾选）'),
    '',
    '我选用的量：' + (variables.length ? variables.map((item) => item.label + '（' + item.unit + '）').join('；') : '（未勾选）'),
    '',
    '补充说明：' + orBlank(draft.variableNotes),
    '',
    '## 3. 建立模型',
    '',
    '我的模型：' + orBlank(draft.model),
    '',
    '选择理由：' + orBlank(draft.modelReason),
    '',
    '## 4. 模型求解',
    '',
    '当前试算参数：',
    ...paramLines(caseData, draft.params),
    '',
    '当前读数：',
    ...readingLines(caseData, draft.params),
    '',
  ]
  if (draft.manualCalculation?.trim()) {
    lines.push('我的手算与读图记录：' + draft.manualCalculation.trim(), '')
  }
  if (draft.baseline) {
    lines.push('对照参数：', ...paramLines(caseData, draft.baseline), '', '对照读数：', ...readingLines(caseData, draft.baseline), '')
  } else {
    lines.push('对照参数：（未设对照）', '')
  }
  lines.push(
    '## 5. 回到实际',
    '',
    '我看过的检验情境：' + (checks.length ? checks.map((item) => item.title).join('；') : '（未查看）'),
    '',
    '我的模型假设：' + orBlank(draft.assumptions),
    '',
    '在什么范围成立 / 什么情况会失效：' + orBlank(draft.validity),
    '',
    '检验依据：' + orBlank(draft.evidence),
    '',
    '我的结论：' + orBlank(draft.conclusion),
    '',
  )
  const pendingReview = reviewChanges(caseData, draft)
  if (pendingReview.length) {
    lines.push('待复核：写出检验依据或结论后，以下内容有变化：' + pendingReview.join('、') + '。', '')
  }
  if (draft.revisions?.length) {
    lines.push('## 修订记录', '')
    draft.revisions.forEach((revision, index) => {
      lines.push('### 记录 ' + (index + 1), '')
      for (const row of revisionEntries(caseData, revision.content)) {
        if (row.value.trim()) lines.push(row.label + '：' + row.value.trim(), '')
      }
      if (revision.note) lines.push('本次记录的说明：' + revision.note, '')
      lines.push('当时的读数：', ...readingLines(caseData, revision.content.params), '')
    })
  }
  return lines.join('\n')
}
