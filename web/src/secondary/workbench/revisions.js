// 修订记录与复核提示：可选操作，只记录学生自己的内容和客观差异。
export const MAX_REVISIONS = 10

export const REVISION_TEXTS = [
  ['problem', '要回答的问题'],
  ['variableNotes', '保留或忽略的因素'],
  ['model', '模型'],
  ['modelReason', '选择模型的理由'],
  ['manualCalculation', '手算与读图记录'],
  ['assumptions', '模型假设'],
  ['validity', '适用范围'],
  ['evidence', '检验依据'],
  ['conclusion', '结论'],
]

const UPSTREAM_TEXTS = ['problem', 'variableNotes', 'model', 'modelReason', 'manualCalculation', 'assumptions', 'validity']

export function upstreamSnapshot(draft) {
  const result = {}
  for (const key of UPSTREAM_TEXTS) result[key] = draft[key] || ''
  result.known = [...(draft.known || [])]
  result.variables = [...(draft.variables || [])]
  result.params = { ...draft.params }
  return result
}

function sameSet(a = [], b = []) {
  return a.length === b.length && a.every((id) => b.includes(id))
}

export function reviewChanges(caseData, draft) {
  const basis = draft?.reviewBasis
  if (!basis) return []
  if (!draft.evidence?.trim() && !draft.conclusion?.trim()) return []
  const changes = []
  for (const [key, label] of REVISION_TEXTS) {
    if (UPSTREAM_TEXTS.includes(key) && (basis[key] || '') !== (draft[key] || '')) changes.push(label)
  }
  if (!sameSet(basis.known, draft.known)) changes.push('选用的已知条件')
  if (!sameSet(basis.variables, draft.variables)) changes.push('选用的量')
  for (const control of caseData.controls) {
    if (basis.params?.[control.id] !== draft.params?.[control.id]) changes.push(control.label)
  }
  return changes
}

const sameUpstream = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// 记录写出检验依据或结论时所依据的内容；旧草稿在第一次修改时补记原来的内容。
export function applyDraftPatch(current, patch) {
  const next = { ...current, ...patch }
  const hadReview = Boolean(current.evidence?.trim() || current.conclusion?.trim())
  const hasReview = Boolean(next.evidence?.trim() || next.conclusion?.trim())
  if (!hasReview) {
    delete next.reviewBasis
    return next
  }
  const writesReview = 'evidence' in patch || 'conclusion' in patch
  if (!current.reviewBasis) {
    if (!hadReview && writesReview) next.reviewBasis = upstreamSnapshot(next)
    else if (hadReview && !sameUpstream(upstreamSnapshot(current), upstreamSnapshot(next))) {
      next.reviewBasis = upstreamSnapshot(current)
    }
  }
  return next
}

export function contentSnapshot(source) {
  const result = {}
  for (const [key] of REVISION_TEXTS) {
    if (key === 'manualCalculation' && typeof source?.[key] !== 'string') continue
    result[key] = typeof source?.[key] === 'string' ? source[key] : ''
  }
  result.known = Array.isArray(source?.known) ? [...source.known] : []
  result.variables = Array.isArray(source?.variables) ? [...source.variables] : []
  result.params = { ...(source?.params || {}) }
  return result
}

export function hasRevisionContent(draft) {
  if (!draft) return false
  return REVISION_TEXTS.some(([key]) => draft[key]?.trim()) || draft.known.length > 0 || draft.variables.length > 0
}

const fmt = (value) => (Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '—')

function entries(caseData, source) {
  const rows = []
  for (const [key, label] of REVISION_TEXTS) rows.push({ key, label, value: source[key] || '' })
  rows.splice(1, 0,
    { key: 'known', label: '选用的已知条件', value: caseData.facts.filter((f) => source.known.includes(f.id)).map((f) => f.label + ' ' + f.value).join('；') },
    { key: 'variables', label: '选用的量', value: caseData.variables.filter((v) => source.variables.includes(v.id)).map((v) => v.label + '（' + v.unit + '）').join('；') },
  )
  for (const control of caseData.controls) {
    rows.push({ key: 'param:' + control.id, label: control.label, value: fmt(source.params[control.id]) + ' ' + control.unit })
  }
  return rows
}

export function revisionEntries(caseData, source) {
  return entries(caseData, source)
}

export function compareRevision(caseData, previous, current) {
  const before = entries(caseData, previous)
  const after = entries(caseData, current)
  const result = []
  before.forEach((row, index) => {
    const key = row.key
    let changed
    if (key === 'known' || key === 'variables') changed = !sameSet(previous[key], current[key])
    else if (key.startsWith('param:')) {
      const id = key.slice(6)
      changed = previous.params[id] !== current.params[id]
    } else changed = row.value !== after[index].value
    if (changed) result.push({ key, label: row.label, before: row.value, after: after[index].value })
  })
  return result
}

export function canAddRevision(caseData, draft) {
  const revisions = draft.revisions || []
  if (revisions.length >= MAX_REVISIONS) return false
  if (!hasRevisionContent(draft)) return false
  const last = revisions[revisions.length - 1]
  if (last && compareRevision(caseData, last.content, draft).length === 0) {
    const note = (draft.revisionNote || '').trim()
    if (!note || note === last.note.trim()) return false
  }
  return true
}

export function addRevision(caseData, draft) {
  if (!canAddRevision(caseData, draft)) return draft
  const revisions = draft.revisions || []
  const next = {
    ...draft,
    revisions: [...revisions, { content: contentSnapshot(draft), note: (draft.revisionNote || '').trim() }],
  }
  delete next.revisionNote
  return next
}
