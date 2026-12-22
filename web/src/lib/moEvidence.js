import { buildThoughtProblem, thoughtParents, withThoughtParents } from './thoughtProblem.js'

function blocksIn(ws) {
  return Array.isArray(ws?.breakdown) ? ws.breakdown : []
}

function questionsIn(ws) {
  if (!ws?.id) return []
  const { questions } = buildThoughtProblem(ws.problemText || '', ws.problemSourceKind, ws.problemPages)
  const hidden = Array.isArray(ws.hiddenQuestions) ? ws.hiddenQuestions : []
  return [
    ...questions.filter(question => !hidden.some(item => item?.id === question.id && item.quote === question.quote)),
    ...blocksIn(ws).filter(block => block?.kind === 'question' && typeof block.id === 'string' && block.id),
  ]
}

export function evidenceTargets(ws) {
  return questionsIn(ws).map(question => ({
    id: question.id,
    label: (typeof question.title === 'string' && question.title.trim()) || '未命名小问',
  }))
}

export function normalizeEvidenceChart(chart) {
  if (!chart || !['source', 'group', 'value', 'summary'].every(key => typeof chart[key] === 'string' && chart[key].trim())) return null
  if (!Array.isArray(chart.points) || !chart.points.length) return null
  for (const point of chart.points) {
    if (typeof point?.x !== 'string' || !Number.isFinite(point.y)) return null
  }
  const { source, group, value, summary, tableKey, groupIndex, valueIndex, points } = chart
  return {
    source, group, value, summary, points: points.map(({ x, y }) => ({ x, y })),
    ...(typeof tableKey === 'string' ? { tableKey } : {}),
    ...(Number.isSafeInteger(groupIndex) && groupIndex >= 0 ? { groupIndex } : {}),
    ...(Number.isSafeInteger(valueIndex) && valueIndex >= 0 ? { valueIndex } : {}),
  }
}

function snapshot(value) {
  return JSON.stringify(value, (_, field) =>
    field && typeof field === 'object' && !Array.isArray(field)
      ? Object.fromEntries(Object.keys(field).sort().map(key => [key, field[key]]))
      : field)
}

function problemSnapshot(ws) {
  return snapshot([ws.problemText || '', ws.problemSourceKind || '', ws.problemPages || []])
}

// A receipt stays in memory. Store only its locator and fingerprint for a later visit.
export function evidenceLink({ wsId, targetId, nodeId, problem, node }) {
  let hash = 2166136261
  for (const c of problem + node) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  return { wsId, targetId, nodeId, version: hash >>> 0 }
}

export function restoreReceipt(ws, link) {
  const node = blocksIn(ws).find(n => n.id === link.nodeId)
  if (!node?.evidenceChart || !node.id.startsWith('mo-evidence:') || node.questionId !== link.targetId || ws.id !== link.wsId) return null
  const receipt = { ...link, problem: problemSnapshot(ws), node: snapshot(node) }
  return evidenceLink(receipt).version === link.version ? receipt : null
}

function findTarget(ws, targetId) {
  const matches = questionsIn(ws).filter(question => question.id === targetId)
  if (matches.length !== 1) throw new Error('找不到目标小问，请重新选择。')
  return matches[0]
}

function checkWorkspace(ws, action) {
  if (!ws?.id || ws.id !== action?.wsId) throw new Error('工作区已切换，请回到原工作区。')
  if (problemSnapshot(ws) !== action.problem) throw new Error('题目已变更，请重新核对图表。')
}

export function prepareEvidence(ws, targetId, chart) {
  const target = findTarget(ws, targetId)
  const evidenceChart = normalizeEvidenceChart(chart)
  if (!evidenceChart) throw new Error('图表数据不完整，请重新绘图。')
  const randomBytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  const nodeId = Array.from(randomBytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return {
    wsId: ws.id,
    targetId,
    nodeId: `mo-evidence:${nodeId}`,
    problem: problemSnapshot(ws),
    target: snapshot(target),
    title: `${evidenceChart.group}与${evidenceChart.value}散点图`,
    chart: evidenceChart,
  }
}

export function applyEvidence(ws, plan) {
  checkWorkspace(ws, plan)
  const target = findTarget(ws, plan.targetId)
  if (snapshot(target) !== plan.target) throw new Error('目标小问已修改，请重新预览。')
  const blocks = blocksIn(ws)
  if (blocks.some(block => block?.id === plan.nodeId)) throw new Error('这张图表已写入思路树。')
  const evidenceChart = normalizeEvidenceChart(plan.chart)
  if (!evidenceChart) throw new Error('图表数据不完整，请重新绘图。')
  const node = withThoughtParents({
    id: plan.nodeId,
    kind: 'evidence',
    questionId: target.id,
    title: plan.title,
    idea: evidenceChart.summary,
    quote: `数据来源：${evidenceChart.source}`,
    steps: [],
    refs: [],
    evidenceChart,
  }, [target.id])
  return {
    patch: { breakdown: [...blocks, node] },
    receipt: { wsId: plan.wsId, problem: plan.problem, targetId: target.id, nodeId: node.id, node: snapshot(node) },
  }
}

export function undoEvidence(ws, receipt) {
  checkWorkspace(ws, receipt)
  const blocks = blocksIn(ws)
  const matches = blocks.filter(block => block?.id === receipt.nodeId)
  if (!matches.length) throw new Error('这张图表已从思路树移除。')
  if (matches.length !== 1 || snapshot(matches[0]) !== receipt.node ||
      blocks.some(block => block && block.id !== receipt.nodeId && thoughtParents(block).includes(receipt.nodeId))) {
    throw new Error('这张图表卡片已修改或与其他卡片有关联，无法自动撤销。')
  }
  return { breakdown: blocks.filter(block => block?.id !== receipt.nodeId) }
}
