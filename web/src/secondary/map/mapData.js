// 中学建模知识图谱与学习进度地图：纯数据、布局与本机进度聚合模块（无 DOM 依赖）
import { SECONDARY_CARDS } from '../catalog.js'
import { loadLastViewed, loadSecondaryFavorites } from '../storage.js'
import { SECONDARY_CASES, CASE_STEPS } from '../workbench/cases.js'
import { caseDraftProgress, loadCaseDraft } from '../workbench/draft.js'
import { STORAGE_KEY as EXPLORER_STORAGE_KEY, MODEL_FAMILY_MAP } from '../explorer/explorerMath.js'
import { LAB_DEFINITIONS } from '../labs/labsMath.js'
import { STUDENT_LAB_IDS } from '../routes.js'

export const EXPLORER_NODE_ID = 'explorer-sandbox'
export const NODE_WIDTH = 186
export const NODE_HEIGHT = 78
export const SVG_WIDTH = 890

export const MAP_COLUMNS = [
  { id: 'foundation', index: 0, code: '01', title: '描述数量与抽样', subtitle: '量、单位与样本来源', x: 18 },
  { id: 'relations', index: 1, code: '02', title: '关系与变化', subtitle: '线性、分段与增长规律', x: 240 },
  { id: 'modeling', index: 2, code: '03', title: '权衡、误差与周期', subtitle: '约束、波动与预测边界', x: 462 },
  { id: 'practice', index: 3, code: '04', title: '课堂案例实战', subtitle: '教学模拟情境与示例数据检验', x: 684 },
]

export const MAP_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'junior', label: '初中' },
  { id: 'senior', label: '高中' },
  { id: 'progress', label: '仅看有进度或收藏' },
]

const CARD_COLUMN_PLACEMENT = {
  'purchase-variables': { col: 0, order: 0 },
  'ratio-scale': { col: 0, order: 1 },
  'unit-dimensional-check': { col: 0, order: 2 },
  'sample-bias': { col: 0, order: 3 },
  'central-tendency-outliers': { col: 0, order: 4 },
  'range-and-spread': { col: 0, order: 5 },
  'ordered-enumeration': { col: 0, order: 6 },
  'frequency-probability-estimate': { col: 0, order: 7 },
  'purchase-graph': { col: 1, order: 0 },
  'tiered-pricing': { col: 1, order: 1 },
  'quadratic-domain-extremum': { col: 1, order: 2 },
  'growth-compare': { col: 1, order: 3 },
  'water-check': { col: 1, order: 4 },
  'linear-trend-and-residual': { col: 1, order: 5 },
  'extrapolation-boundary': { col: 1, order: 6 },
  'correlation-not-causation': { col: 1, order: 7 },
  'budget-constraints': { col: 2, order: 0 },
  'optimization-tradeoff': { col: 2, order: 1 },
  'discrete-vs-continuous-rounding': { col: 2, order: 2 },
  'tide-cycle': { col: 2, order: 3 },
  'periodic-phase': { col: 2, order: 4 },
  'tide-check': { col: 2, order: 5 },
  'conditional-probability-base-rate': { col: 2, order: 6 },
  'expected-value-vs-risk': { col: 2, order: 7 },
}

const CONCEPT_LINKS = [
  { from: 'purchase-variables', to: 'purchase-graph', label: '从变量到关系' },
  { from: 'ratio-scale', to: 'purchase-graph', label: '正比例到一次函数变化率' },
  { from: 'sample-bias', to: 'water-check', label: '样本与估计偏差' },
  { from: 'purchase-graph', to: 'tiered-pricing', label: '单段到分段' },
  { from: 'purchase-graph', to: 'budget-constraints', label: '关系到约束' },
  { from: 'purchase-graph', to: 'growth-compare', label: '线性到指数' },
  { from: 'water-check', to: 'tide-check', label: '误差到阈值边界' },
  { from: 'budget-constraints', to: 'optimization-tradeoff', label: '单约束到双目标' },
  { from: 'tide-cycle', to: 'periodic-phase', label: '周期到相位叠加' },
  { from: 'purchase-variables', to: 'unit-dimensional-check', label: '单位到换算与一致检验' },
  { from: 'sample-bias', to: 'central-tendency-outliers', label: '样本与代表值' },
  { from: 'central-tendency-outliers', to: 'range-and-spread', label: '代表值到波动' },
  { from: 'purchase-graph', to: 'quadratic-domain-extremum', label: '线性到二次最值' },
  { from: 'water-check', to: 'linear-trend-and-residual', label: '误差到残差检验' },
  { from: 'linear-trend-and-residual', to: 'extrapolation-boundary', label: '拟合到外推边界' },
  { from: 'growth-compare', to: 'extrapolation-boundary', label: '趋势模型到外推边界' },
  { from: 'purchase-variables', to: 'ordered-enumeration', label: '明确变量到有序枚举' },
  { from: 'ordered-enumeration', to: 'frequency-probability-estimate', label: '列举计数到随机频率' },
  { from: 'linear-trend-and-residual', to: 'correlation-not-causation', label: '相关与因果辨析' },
  { from: 'budget-constraints', to: 'discrete-vs-continuous-rounding', label: '约束到离散取整' },
  { from: 'frequency-probability-estimate', to: 'conditional-probability-base-rate', label: '频率到条件概率' },
  { from: 'conditional-probability-base-rate', to: 'expected-value-vs-risk', label: '概率到期望权衡' },
]

export const EXPLORER_RELATED_CARDS = ['purchase-graph', 'tiered-pricing', 'growth-compare', 'water-check']

// 知识卡 → 关联原理微实验（仅包含符合初高中课标的学生微实验，排除超纲实验）。
const STUDENT_LAB_SET = new Set(STUDENT_LAB_IDS)
export const CARD_LAB_LINKS = (() => {
  const links = {}
  for (const lab of LAB_DEFINITIONS) {
    if (!STUDENT_LAB_SET.has(lab.id)) continue
    for (const card of lab.relatedCards || []) {
      if (!links[card.id]) links[card.id] = { href: '#/secondary/labs/' + lab.id, label: '打开原理微实验：' + lab.title, labId: lab.id }
    }
  }
  return links
})()

const LEVEL_TEXT = { junior: '初中', senior: '高中', both: '初高中通用' }

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function readExplorerProgress(storage) {
  const empty = {
    started: false,
    datasetTitle: null,
    isBuiltIn: true,
    rowCount: 0,
    holdoutCount: 0,
    activeModelCount: 0,
    hasNote: false,
  }
  try {
    const store = resolveStorage(storage)
    if (!store) return empty
    const raw = store.getItem(EXPLORER_STORAGE_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.rows)) return empty
    const validRows = parsed.rows.filter(
      (r) => r && typeof r === 'object' && Number.isFinite(Number(r.x)) && Number.isFinite(Number(r.y))
    )
    if (validRows.length === 0) return empty
    const activeModels = Array.isArray(parsed.activeModels)
      ? parsed.activeModels.filter((id) => Boolean(MODEL_FAMILY_MAP[id]))
      : []
    return {
      started: true,
      datasetTitle: typeof parsed.datasetTitle === 'string' && parsed.datasetTitle.trim() ? parsed.datasetTitle.trim() : '自定义小数据',
      isBuiltIn: Boolean(parsed.isBuiltIn),
      rowCount: validRows.length,
      holdoutCount: validRows.filter((r) => Boolean(r.holdout)).length,
      activeModelCount: activeModels.length,
      hasNote: typeof parsed.studentNote === 'string' && Boolean(parsed.studentNote.trim()),
    }
  } catch {
    return empty
  }
}

export function readSecondaryProgress(storage, { cards = SECONDARY_CARDS, cases = SECONDARY_CASES } = {}) {
  const validCardIds = new Set(cards.map((c) => c.id))
  let favorites = []
  let lastViewed = null

  try {
    const rawFavs = loadSecondaryFavorites(storage)
    favorites = [...new Set(rawFavs.filter((id) => validCardIds.has(id)))]
  } catch {
    favorites = []
  }

  try {
    const rawLast = loadLastViewed(storage)
    lastViewed = rawLast && validCardIds.has(rawLast) ? rawLast : null
  } catch {
    lastViewed = null
  }

  const caseProgress = {}
  let inProgressCasesCount = 0
  let completedConclusionCasesCount = 0
  let totalRevisionsCount = 0

  for (const caseData of cases) {
    let prog = null
    let draft = null
    try {
      prog = caseDraftProgress(caseData, storage)
      draft = loadCaseDraft(caseData, storage)
    } catch {
      prog = null
      draft = null
    }

    const started = Boolean(prog)
    const step = started ? prog.step : 0
    const stepNumber = started ? prog.step + 1 : 0
    const revisions = started ? prog.revisions : 0
    const pendingReview = Boolean(prog?.pendingReview)
    const hasConclusion = Boolean(draft?.conclusion?.trim())
    const hasNotes = Boolean(
      draft &&
        ['problem', 'variableNotes', 'model', 'modelReason', 'assumptions', 'validity', 'evidence', 'conclusion', 'manualCalculation'].some(
          (key) => typeof draft[key] === 'string' && draft[key].trim()
        )
    )

    if (started) inProgressCasesCount += 1
    if (hasConclusion) completedConclusionCasesCount += 1
    totalRevisionsCount += revisions

    caseProgress[caseData.id] = {
      started,
      step,
      stepNumber,
      stepLabel: started ? CASE_STEPS[step]?.title || ('第 ' + stepNumber + ' 步') : null,
      revisions,
      pendingReview,
      hasConclusion,
      hasNotes,
    }
  }

  const explorer = readExplorerProgress(storage)
  const touchedCardSet = new Set(favorites)
  if (lastViewed) touchedCardSet.add(lastViewed)

  return {
    favorites,
    lastViewed,
    cases: caseProgress,
    explorer,
    summary: {
      totalCards: cards.length,
      totalCases: cases.length,
      favoritedCardsCount: favorites.length,
      lastViewedCardId: lastViewed,
      viewedOrFavoritedCardsCount: touchedCardSet.size,
      inProgressCasesCount,
      completedConclusionCasesCount,
      totalRevisionsCount,
      explorerStarted: explorer.started,
      activeNodesCount: touchedCardSet.size + inProgressCasesCount + (explorer.started ? 1 : 0),
    },
  }
}

export function computeBezierPath(fromNode, toNode) {
  if (fromNode.colIndex === toNode.colIndex) {
    const upper = fromNode.cy <= toNode.cy ? fromNode : toNode
    const lower = fromNode.cy <= toNode.cy ? toNode : fromNode
    const verticalGap = lower.y - (upper.y + upper.height)
    if (verticalGap >= 0 && verticalGap <= 64) {
      const x = upper.cx
      const y1 = upper.y + upper.height
      const y2 = lower.y
      const midY = (y1 + y2) / 2
      return 'M ' + x + ' ' + y1 + ' C ' + x + ' ' + midY + ', ' + x + ' ' + midY + ', ' + x + ' ' + y2
    }
    const rx = upper.x + upper.width
    const arcX = rx + 26
    return 'M ' + rx + ' ' + upper.cy + ' C ' + arcX + ' ' + upper.cy + ', ' + arcX + ' ' + lower.cy + ', ' + rx + ' ' + lower.cy
  }

  const leftToRight = fromNode.x < toNode.x
  const sx = leftToRight ? fromNode.x + fromNode.width : fromNode.x
  const sy = fromNode.cy
  const ex = leftToRight ? toNode.x : toNode.x + toNode.width
  const ey = toNode.cy
  const span = Math.abs(ex - sx)
  const dx = Math.max(40, Math.round(span * 0.44))
  const c1x = leftToRight ? sx + dx : sx - dx
  const c2x = leftToRight ? ex - dx : ex + dx
  return 'M ' + sx + ' ' + sy + ' C ' + c1x + ' ' + sy + ', ' + c2x + ' ' + ey + ', ' + ex + ' ' + ey
}

export function buildConceptGraph({ cards = SECONDARY_CARDS, cases = SECONDARY_CASES, progress = null } = {}) {
  const safeProgress = progress || readSecondaryProgress(null, { cards, cases })
  const favoriteSet = new Set(safeProgress.favorites || [])

  const buckets = [[], [], [], []]

  for (const [idx, card] of cards.entries()) {
    const placement = CARD_COLUMN_PLACEMENT[card.id] || {
      col: card.level === 'junior' ? 0 : 2,
      order: 100 + idx,
    }
    const isFav = favoriteSet.has(card.id)
    const isLast = safeProgress.lastViewed === card.id
    const statusBadges = []
    if (isFav) statusBadges.push({ kind: 'fav', label: '已收藏' })
    if (isLast) statusBadges.push({ kind: 'last', label: '上次看到' })

    buckets[placement.col].push({
      sortOrder: placement.order,
      id: card.id,
      kind: 'card',
      level: card.level,
      levelLabel: LEVEL_TEXT[card.level] || card.level,
      topic: card.topic,
      title: card.title,
      summary: card.definition,
      extraHint: card.applications,
      href: '#/secondary/' + card.id,
      secondaryHref: CARD_LAB_LINKS[card.id]?.href || null,
      secondaryLabel: CARD_LAB_LINKS[card.id]?.label || null,
      statusBadges,
      hasProgress: isFav || isLast,
      progressData: { isFavorite: isFav, isLastViewed: isLast },
      colIndex: placement.col,
    })
  }

  for (const [idx, caseItem] of cases.entries()) {
    const cp = safeProgress.cases?.[caseItem.id] || {
      started: false,
      step: 0,
      stepNumber: 0,
      stepLabel: null,
      revisions: 0,
      pendingReview: false,
      hasConclusion: false,
      hasNotes: false,
    }
    const statusBadges = []
    if (cp.started) statusBadges.push({ kind: 'step', label: '进行中第 ' + cp.stepNumber + ' 步' })
    if (cp.revisions > 0) statusBadges.push({ kind: 'rev', label: '含 ' + cp.revisions + ' 条修订' })
    if (cp.hasConclusion) statusBadges.push({ kind: 'done', label: '已写结论' })
    if (cp.pendingReview) statusBadges.push({ kind: 'warn', label: '待复核' })

    buckets[3].push({
      sortOrder: (caseItem.level === 'junior' ? 0 : 50) + idx,
      id: 'case:' + caseItem.id,
      rawId: caseItem.id,
      kind: 'case',
      level: caseItem.level,
      levelLabel: LEVEL_TEXT[caseItem.level] || caseItem.level,
      topic: '课堂案例',
      title: caseItem.title,
      summary: caseItem.summary,
      extraHint: caseItem.question || '',
      href: cp.started ? '#/secondary/cases/' + caseItem.id + '?step=' + cp.stepNumber : '#/secondary/cases/' + caseItem.id,
      secondaryHref: null,
      secondaryLabel: null,
      relatedCards: Array.isArray(caseItem.relatedCards) ? caseItem.relatedCards : [],
      statusBadges,
      hasProgress: cp.started,
      progressData: cp,
      colIndex: 3,
    })
  }

  const exp = safeProgress.explorer || {
    started: false,
    datasetTitle: null,
    rowCount: 0,
    holdoutCount: 0,
    activeModelCount: 0,
    hasNote: false,
  }
  const expBadges = []
  if (exp.started) {
    expBadges.push({ kind: 'explorer', label: '已存 ' + exp.rowCount + ' 组数据' })
    if (exp.hasNote) expBadges.push({ kind: 'done', label: '已写记录' })
  }
  buckets[3].push({
    sortOrder: 999,
    id: EXPLORER_NODE_ID,
    kind: 'explorer',
    level: 'both',
    levelLabel: LEVEL_TEXT.both,
    topic: '自由探索工坊',
    title: '小数据探索工坊',
    summary: '选用教学模拟数据集，或录入、粘贴小数据表，手动调节并同屏对比一次线性、分段折线、二次函数与指数增长模型。',
    extraHint: exp.started && exp.datasetTitle ? '当前保存数据集：' + exp.datasetTitle + '（' + exp.activeModelCount + ' 条模型曲线）' : '内置 6 组教学模拟数据集（示例数据），支持勾选留作检验点并导出 Markdown 实验记录。',
    href: '#/secondary/explorer',
    secondaryHref: null,
    statusBadges: expBadges,
    hasProgress: exp.started,
    progressData: exp,
    colIndex: 3,
  })

  for (const col of buckets) col.sort((a, b) => a.sortOrder - b.sortOrder)

  const maxRows = Math.max(1, ...buckets.map((col) => col.length))
  const headerBottom = 78
  const bottomPad = 28
  const baseRowStep = 96
  const bodyHeight = Math.max(450, maxRows * baseRowStep)
  const height = headerBottom + bodyHeight + bottomPad

  const nodes = []
  const nodeMap = {}

  for (let colIdx = 0; colIdx < buckets.length; colIdx++) {
    const colItems = buckets[colIdx]
    const colX = MAP_COLUMNS[colIdx].x
    const count = colItems.length
    const step = count <= 1 ? baseRowStep : Math.min(116, Math.max(92, Math.floor((bodyHeight - NODE_HEIGHT) / (count - 1))))
    const totalSpan = count <= 1 ? NODE_HEIGHT : (count - 1) * step + NODE_HEIGHT
    const startY = headerBottom + Math.max(0, Math.round((bodyHeight - totalSpan) / 2))

    for (let rowIdx = 0; rowIdx < count; rowIdx++) {
      const item = colItems[rowIdx]
      const y = startY + rowIdx * step
      const node = {
        ...item,
        x: colX,
        y,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        cx: colX + Math.round(NODE_WIDTH / 2),
        cy: y + Math.round(NODE_HEIGHT / 2),
      }
      nodes.push(node)
      nodeMap[node.id] = node
    }
  }

  const edges = []
  const edgeKeys = new Set()

  function addEdge(fromId, toId, kind, label) {
    if (!nodeMap[fromId] || !nodeMap[toId] || fromId === toId) return
    const key = fromId + '->' + toId + ':' + kind
    if (edgeKeys.has(key)) return
    edgeKeys.add(key)
    edges.push({
      id: key,
      from: fromId,
      to: toId,
      kind,
      label,
      path: computeBezierPath(nodeMap[fromId], nodeMap[toId]),
    })
  }

  for (const link of CONCEPT_LINKS) {
    addEdge(link.from, link.to, 'concept', link.label)
  }

  for (const caseItem of cases) {
    const caseNodeId = 'case:' + caseItem.id
    for (const cardId of caseItem.relatedCards || []) {
      addEdge(cardId, caseNodeId, 'case-card', '案例关联')
    }
  }

  for (const cardId of EXPLORER_RELATED_CARDS) {
    addEdge(cardId, EXPLORER_NODE_ID, 'explorer', '工坊模型对照')
  }

  const adjacency = {}
  for (const node of nodes) adjacency[node.id] = []
  for (const edge of edges) {
    if (!adjacency[edge.from].includes(edge.to)) adjacency[edge.from].push(edge.to)
    if (!adjacency[edge.to].includes(edge.from)) adjacency[edge.to].push(edge.from)
  }

  return {
    width: SVG_WIDTH,
    height,
    columns: MAP_COLUMNS,
    nodes,
    edges,
    adjacency,
    nodeMap,
    summary: safeProgress.summary,
  }
}

export function filterGraphNodes(graph, filterId = 'all') {
  const visibleNodeIds = new Set()
  for (const node of graph.nodes) {
    let keep = true
    if (filterId === 'junior') keep = node.level === 'junior' || node.level === 'both'
    else if (filterId === 'senior') keep = node.level === 'senior' || node.level === 'both'
    else if (filterId === 'progress') keep = Boolean(node.hasProgress)
    if (keep) visibleNodeIds.add(node.id)
  }

  const visibleNodes = graph.nodes.filter((n) => visibleNodeIds.has(n.id))
  const visibleEdges = graph.edges.filter((e) => visibleNodeIds.has(e.from) && visibleNodeIds.has(e.to))

  return { visibleNodeIds, visibleNodes, visibleEdges }
}
