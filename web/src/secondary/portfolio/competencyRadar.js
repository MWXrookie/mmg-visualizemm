// 学习档案 2.0 · 6 维建模能力雷达（纯确定性、可解释计算，无 DOM 依赖）。
// 每一维都由若干条「可核对的本机记录」加权累加得到：得分 = 已获得权重 / 该维总权重 × 100。
// 不打分排名、不自动判优，只把「哪些已完成的记录贡献了这一维」原样列出来。

import { SECONDARY_CARDS, SECONDARY_CARD_IDS } from '../catalog.js'
import { CASE_STEPS, SECONDARY_CASES } from '../workbench/cases.js'
import { evaluateCaseSteps } from './portfolioData.js'

export const RADAR_AXES = [
  {
    id: 'abstraction',
    label: '问题抽象',
    short: '问题抽象',
    basis: '第 1 步「实际问题」与第 2 步「抽象成数学问题」的填写记录，以及「变量与单位」「约束与可行解」知识卡足迹',
  },
  {
    id: 'relation',
    label: '关系建模',
    short: '关系建模',
    basis: '第 3 步「建立模型」的填写记录，以及一次函数、比例缩放、分段计费、周期、增长与相位等关系类知识卡足迹',
  },
  {
    id: 'verification',
    label: '参数检验',
    short: '参数检验',
    basis: '第 4 步「模型求解」中的参数调整、对照基线与检验项记录，以及「估计值、实测值与误差」「误差与阈值判断」知识卡足迹',
  },
  {
    id: 'bias',
    label: '误差与偏差',
    short: '误差与偏差',
    basis: '抽样偏差、误差与外推相关知识卡足迹，案例中的检验依据与适用范围记录，以及探索工坊留作检验的数据行',
  },
  {
    id: 'tradeoff',
    label: '权衡决策',
    short: '权衡决策',
    basis: '「双目标权衡与可行域」「分段计费与转折点」知识卡足迹，以及涉及多方案比较、分层计费与路线权衡的案例记录',
  },
  {
    id: 'report',
    label: '报告表达',
    short: '报告表达',
    basis: '第 5 步「回到实际」的结论记录、已保存的修订版本，以及探索工坊的观察记录',
  },
]

const CARD_TITLE = new Map(SECONDARY_CARDS.map((card) => [card.id, card.title]))
const VALID_CARDS = new Set(SECONDARY_CARD_IDS)
const LEVEL_LABEL = { junior: '初中', senior: '高中' }

// 每张知识卡对各维的归属（一张卡可同时支撑多个维度）。
const CARD_AXIS_MAP = {
  abstraction: ['purchase-variables', 'budget-constraints'],
  relation: ['purchase-graph', 'ratio-scale', 'tiered-pricing', 'growth-compare', 'tide-cycle', 'periodic-phase'],
  verification: ['water-check', 'tide-check'],
  bias: ['sample-bias', 'water-check', 'tide-check', 'growth-compare'],
  tradeoff: ['optimization-tradeoff', 'tiered-pricing', 'budget-constraints'],
  report: [],
}

const TRADEOFF_CASES = ['junior-purchase', 'junior-water', 'junior-commute']

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function cardLabel(cardId, favorites, lastViewed) {
  const title = CARD_TITLE.get(cardId) || cardId
  const tags = []
  if (favorites.has(cardId)) tags.push('已收藏')
  if (lastViewed === cardId) tags.push('上次阅读')
  return '《' + title + '》（' + tags.join(' · ') + '）'
}

function round1(value) {
  return Math.round(value * 10) / 10
}

// 把快照整理成逐案例的客观事实，供各维规则复用。
function collectFacts(snapshot) {
  const favorites = new Set((snapshot?.cards?.favorites || []).filter((id) => VALID_CARDS.has(id)))
  const lastViewedRaw = snapshot?.cards?.lastViewed
  const lastViewed = lastViewedRaw && VALID_CARDS.has(lastViewedRaw) ? lastViewedRaw : null
  const touched = new Set(favorites)
  if (lastViewed) touched.add(lastViewed)

  const cases = SECONDARY_CASES.map((caseData) => {
    const draft = snapshot?.cases?.[caseData.id] || null
    const flags = draft ? evaluateCaseSteps(caseData, draft) : [false, false, false, false, false]
    // evaluateCaseSteps 的 5 个标记依次对应：问题与变量 / 模型 / 参数求解 / 假设与适用范围 / 检验与结论
    const hasVariables = Boolean(draft && (draft.known?.length > 0 || draft.variables?.length > 0 || draft.variableNotes?.trim()))
    const revisions = Array.isArray(draft?.revisions) ? draft.revisions.length : 0
    return {
      id: caseData.id,
      title: caseData.title,
      levelLabel: LEVEL_LABEL[caseData.level] || caseData.level,
      draft,
      flags,
      revisions,
      checksSeen: Array.isArray(draft?.checksSeen) ? draft.checksSeen.length : 0,
      hasBaseline: Boolean(draft?.baseline),
      hasEvidence: hasText(draft?.evidence),
      hasValidity: hasText(draft?.validity),
      hasAssumptions: hasText(draft?.assumptions),
      hasConclusion: hasText(draft?.conclusion),
      started: Boolean(draft),
    }
  })

  const explorer = snapshot?.explorer || null
  const rows = Array.isArray(explorer?.rows) ? explorer.rows : []
  return {
    favorites,
    lastViewed,
    touched,
    cases,
    explorer: explorer
      ? {
          started: true,
          title: explorer.datasetTitle || '自定义小数据',
          rowCount: rows.length,
          holdoutCount: rows.filter((row) => row.holdout).length,
          modelCount: Array.isArray(explorer.activeModels) ? explorer.activeModels.length : 0,
          hasNote: hasText(explorer.studentNote),
        }
      : { started: false, title: '', rowCount: 0, holdoutCount: 0, modelCount: 0, hasNote: false },
  }
}

function cardItems(axisId, facts, weightEach) {
  return (CARD_AXIS_MAP[axisId] || []).map((cardId) => {
    const done = facts.touched.has(cardId)
    return {
      id: 'card:' + cardId,
      kind: 'card',
      label: '知识卡 ' + cardLabel(cardId, facts.favorites, facts.lastViewed).replace(/（）$/, '（尚未收藏或阅读）'),
      weight: weightEach,
      done,
      earned: done ? weightEach : 0,
      href: '#/secondary/' + cardId,
    }
  })
}

function caseHref(caseId) {
  return '#/secondary/cases/' + caseId
}

function buildAxisItems(axisId, facts) {
  const items = []
  const cases = facts.cases
  if (axisId === 'abstraction') {
    items.push(...cardItems(axisId, facts, 10))
    for (const c of cases) {
      const done = c.flags[0] || c.hasVariables || c.hasAssumptions
      const parts = []
      if (c.flags[0]) parts.push(CASE_STEPS[0].title)
      if (c.hasVariables) parts.push('已知量与变量')
      if (c.hasAssumptions) parts.push('模型假设')
      items.push({
        id: 'case:' + c.id,
        kind: 'case',
        label: c.levelLabel + '案例《' + c.title + '》：' + (done ? '已记录' + parts.join('、') : '尚未记录问题或变量'),
        weight: 80 / cases.length,
        done,
        earned: done ? 80 / cases.length : 0,
        href: caseHref(c.id),
      })
    }
  } else if (axisId === 'relation') {
    items.push(...cardItems(axisId, facts, 5))
    for (const c of cases) {
      const done = c.flags[1]
      items.push({
        id: 'case:' + c.id,
        kind: 'case',
        label: c.levelLabel + '案例《' + c.title + '》：' + (done ? '已记录所选模型或建模理由' : '尚未记录模型'),
        weight: 60 / cases.length,
        done,
        earned: done ? 60 / cases.length : 0,
        href: caseHref(c.id),
      })
    }
    const multi = facts.explorer.started && facts.explorer.modelCount >= 2
    items.push({
      id: 'explorer:models',
      kind: 'explorer',
      label: facts.explorer.started
        ? '探索工坊《' + facts.explorer.title + '》：同时对照 ' + facts.explorer.modelCount + ' 个模型' + (multi ? '' : '（对照 2 个及以上模型可计入）')
        : '探索工坊：尚未保存数据（同时对照 2 个及以上模型可计入）',
      weight: 10,
      done: multi,
      earned: multi ? 10 : 0,
      href: '#/secondary/explorer',
    })
  } else if (axisId === 'verification') {
    items.push(...cardItems(axisId, facts, 10))
    for (const c of cases) {
      const done = c.flags[2] || c.checksSeen > 0 || c.hasBaseline
      const parts = []
      if (c.flags[2]) parts.push('已调整参数或进入' + CASE_STEPS[3].title)
      if (c.hasBaseline) parts.push('已保存对照基线')
      if (c.checksSeen > 0) parts.push('已查看 ' + c.checksSeen + ' 项检验')
      items.push({
        id: 'case:' + c.id,
        kind: 'case',
        label: c.levelLabel + '案例《' + c.title + '》：' + (done ? parts.join('、') : '尚未调整参数或查看检验'),
        weight: 70 / cases.length,
        done,
        earned: done ? 70 / cases.length : 0,
        href: caseHref(c.id),
      })
    }
    const holdout = facts.explorer.started && facts.explorer.holdoutCount > 0
    items.push({
      id: 'explorer:holdout',
      kind: 'explorer',
      label: holdout
        ? '探索工坊：留出 ' + facts.explorer.holdoutCount + ' 行数据作检验'
        : '探索工坊：尚未留出检验数据行',
      weight: 10,
      done: holdout,
      earned: holdout ? 10 : 0,
      href: '#/secondary/explorer',
    })
  } else if (axisId === 'bias') {
    items.push(...cardItems(axisId, facts, 10))
    for (const c of cases) {
      const done = c.hasEvidence || c.hasValidity
      const parts = []
      if (c.hasEvidence) parts.push('已写检验依据')
      if (c.hasValidity) parts.push('已写适用范围')
      items.push({
        id: 'case:' + c.id,
        kind: 'case',
        label: c.levelLabel + '案例《' + c.title + '》：' + (done ? parts.join('、') : '尚未记录检验依据或适用范围'),
        weight: 50 / cases.length,
        done,
        earned: done ? 50 / cases.length : 0,
        href: caseHref(c.id),
      })
    }
    const holdout = facts.explorer.started && facts.explorer.holdoutCount > 0
    items.push({
      id: 'explorer:holdout',
      kind: 'explorer',
      label: holdout
        ? '探索工坊：留出 ' + facts.explorer.holdoutCount + ' 行数据核对残差与外推'
        : '探索工坊：尚未留出检验数据行',
      weight: 10,
      done: holdout,
      earned: holdout ? 10 : 0,
      href: '#/secondary/explorer',
    })
  } else if (axisId === 'tradeoff') {
    items.push(...cardItems(axisId, facts, 10))
    for (const c of cases.filter((item) => TRADEOFF_CASES.includes(item.id))) {
      const done = c.flags[2] || c.flags[4] || c.hasConclusion
      items.push({
        id: 'case:' + c.id,
        kind: 'case',
        label: c.levelLabel + '案例《' + c.title + '》：' + (done ? '已建立模型或写出方案比较结论' : '尚未建立比较方案的模型'),
        weight: 10,
        done,
        earned: done ? 10 : 0,
        href: caseHref(c.id),
      })
    }
    const startedCount = cases.filter((c) => c.started).length
    const multiCase = startedCount >= 2
    items.push({
      id: 'cases:multi',
      kind: 'case',
      label: '已在 ' + startedCount + ' 个课堂案例中留下记录' + (multiCase ? '（2 个及以上可对照不同情境的取舍）' : '（2 个及以上可计入）'),
      weight: 10,
      done: multiCase,
      earned: multiCase ? 10 : 0,
      href: '#/secondary/cases',
    })
  } else if (axisId === 'report') {
    for (const c of cases) {
      items.push({
        id: 'case-step5:' + c.id,
        kind: 'case',
        label: c.levelLabel + '案例《' + c.title + '》：' + (c.flags[4] ? '已记录' + CASE_STEPS[4].title + '环节' : '尚未记录' + CASE_STEPS[4].title + '环节'),
        weight: 6,
        done: c.flags[4],
        earned: c.flags[4] ? 6 : 0,
        href: caseHref(c.id),
      })
    }
    for (const c of cases) {
      items.push({
        id: 'case-conclusion:' + c.id,
        kind: 'case',
        label: c.levelLabel + '案例《' + c.title + '》：' + (c.hasConclusion ? '已写出结论' : '尚未写出结论'),
        weight: 4,
        done: c.hasConclusion,
        earned: c.hasConclusion ? 4 : 0,
        href: caseHref(c.id),
      })
    }
    for (const c of cases) {
      const earned = Math.min(c.revisions, 2) * 2.5
      items.push({
        id: 'case-revisions:' + c.id,
        kind: 'revision',
        label: c.levelLabel + '案例《' + c.title + '》：已保存 ' + c.revisions + ' 条修订' + (c.revisions >= 2 ? '' : '（每条计 2.5，满 2 条计满）'),
        weight: 5,
        done: c.revisions > 0,
        earned,
        href: caseHref(c.id),
      })
    }
    items.push({
      id: 'explorer:note',
      kind: 'explorer',
      label: facts.explorer.hasNote ? '探索工坊：已写观察与判断记录' : '探索工坊：尚未写观察记录',
      weight: 10,
      done: facts.explorer.hasNote,
      earned: facts.explorer.hasNote ? 10 : 0,
      href: '#/secondary/explorer',
    })
  }
  return items
}

export function computeCompetencyRadar(snapshot) {
  const facts = collectFacts(snapshot)
  const axes = RADAR_AXES.map((axis, index) => {
    const items = buildAxisItems(axis.id, facts).map((item) => ({
      ...item,
      weight: round1(item.weight),
      earned: round1(item.earned),
    }))
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0)
    const earnedWeight = items.reduce((sum, item) => sum + item.earned, 0)
    const score = totalWeight > 0 ? Math.max(0, Math.min(100, Math.round((earnedWeight / totalWeight) * 100))) : 0
    return {
      ...axis,
      index,
      score,
      totalWeight: round1(totalWeight),
      earnedWeight: round1(earnedWeight),
      items,
      contributedCount: items.filter((item) => item.earned > 0).length,
      itemCount: items.length,
    }
  })
  const average = Math.round(axes.reduce((sum, axis) => sum + axis.score, 0) / axes.length)
  const strongest = [...axes].sort((a, b) => b.score - a.score || a.index - b.index)[0]
  const weakest = [...axes].sort((a, b) => a.score - b.score || a.index - b.index)[0]
  const hasAnyRecord =
    facts.touched.size > 0 || facts.cases.some((c) => c.started) || facts.explorer.started
  return {
    axes,
    average,
    strongestId: strongest.id,
    weakestId: weakest.id,
    hasAnyRecord,
    touchedCardCount: facts.touched.size,
  }
}

// 雷达几何：返回每个轴的角度、网格顶点与数据多边形顶点（SVG 坐标系，y 向下）。
export function radarGeometry({ cx, cy, radius, count = 6, scores = [] }) {
  const angleAt = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / count
  const point = (i, r) => ({
    x: round1(cx + r * Math.cos(angleAt(i))),
    y: round1(cy + r * Math.sin(angleAt(i))),
  })
  const rings = [0.25, 0.5, 0.75, 1].map((ratio) => ({
    ratio,
    points: Array.from({ length: count }, (_, i) => point(i, radius * ratio)),
  }))
  const axisEnds = Array.from({ length: count }, (_, i) => point(i, radius))
  const labelPoints = Array.from({ length: count }, (_, i) => point(i, radius + 26))
  const dataPoints = Array.from({ length: count }, (_, i) => {
    const score = Number.isFinite(scores[i]) ? Math.max(0, Math.min(100, scores[i])) : 0
    return point(i, (radius * score) / 100)
  })
  const toAttr = (pts) => pts.map((p) => p.x + ',' + p.y).join(' ')
  return {
    rings: rings.map((ring) => ({ ...ring, attr: toAttr(ring.points) })),
    axisEnds,
    labelPoints,
    dataPoints,
    dataAttr: toAttr(dataPoints),
  }
}
