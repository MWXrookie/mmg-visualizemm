// 教师备课台 2.0：离线整班小组 JSON 客观汇总矩阵（纯 JS，可供单测检查）。
// 严格保持中性：只并列呈现各组参数、客观读数、残差与文字记录，绝不打分、排名或判定优劣。

import { SECONDARY_CASES, findSecondaryCase } from '../workbench/cases.js'
import {
  GROUP_SCHEMA,
  computeGroupComparison,
  getDemoGroups,
  validateGroupPackage,
} from '../compare/compareData.js'

export const MIN_CLASS_FILES = 2
export const MAX_CLASS_FILES = 12
export const MIN_COMPARE_SELECTION = 2
export const MAX_COMPARE_SELECTION = 4
export const MAX_CLASS_FILE_BYTES = 262144
export const COMPARE_HANDOFF_KEY = 'mmg_secondary_teacher_compare_handoff_v1'
export const COMPARE_HANDOFF_SCHEMA = 'mmg_secondary_teacher_compare_handoff_v1'

const round2 = (v) => Math.round(v * 100) / 100

function num(value, digits = 2) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  const text = value.toFixed(digits)
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text
}

function signed(value, unit = '') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  const abs = num(Math.abs(value))
  if (abs === '0') return '0' + unit
  return (value > 0 ? '+' : '-') + abs + unit
}

function snippet(text, max = 72) {
  const clean = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : ''
  if (!clean) return '（未填写）'
  return clean.length > max ? clean.slice(0, max) + '…' : clean
}

// 把一个文件内容解析成 1 个或多个候选方案对象（支持单对象、数组、{ groups: [...] } 对比包）
function splitCandidates(text) {
  const trimmed = String(text || '').trim()
  if (!trimmed) return { ok: false, error: '文件内容为空。' }
  let obj
  try {
    obj = JSON.parse(trimmed)
  } catch {
    return { ok: false, error: 'JSON 格式有误，请检查括号、引号或逗号是否完整。' }
  }
  if (Array.isArray(obj)) return { ok: true, items: obj }
  if (obj && typeof obj === 'object' && Array.isArray(obj.groups)) return { ok: true, items: obj.groups }
  return { ok: true, items: [obj] }
}

// 批量解析教师拖入 / 选择的小组 JSON 文件。
// files: [{ name, text, size? }]
// 返回：{ ok, error, fileCount, accepted, otherCase, rejected }
//   accepted  —— 属于当前案例且校验通过的小组
//   otherCase —— 校验通过但属于其他案例的小组（不计入当前矩阵）
//   rejected  —— 无法解析或校验失败的文件 / 方案及原因
export function parseClassFiles(files, caseId) {
  const list = Array.isArray(files) ? files : []
  const caseData = findSecondaryCase(caseId)
  const result = { ok: false, error: '', fileCount: list.length, accepted: [], otherCase: [], rejected: [] }
  if (!caseData) {
    result.error = '未识别的案例，无法汇总整班方案。'
    return result
  }
  if (list.length < MIN_CLASS_FILES || list.length > MAX_CLASS_FILES) {
    result.error = `整班汇总需要一次选择 ${MIN_CLASS_FILES}–${MAX_CLASS_FILES} 个 .json 文件（当前 ${list.length} 个）。`
    return result
  }
  list.forEach((file, fileIndex) => {
    const fileName = (file && typeof file.name === 'string' && file.name) || `文件 ${fileIndex + 1}`
    if (file && typeof file.size === 'number' && file.size > MAX_CLASS_FILE_BYTES) {
      result.rejected.push({ fileName, reason: '文件超过 256 KB，请确认是小组方案 JSON。' })
      return
    }
    if (file && typeof file.name === 'string' && file.name && !/\.json$/i.test(file.name)) {
      result.rejected.push({ fileName, reason: '不是 .json 文件。' })
      return
    }
    const split = splitCandidates(file && file.text)
    if (!split.ok) {
      result.rejected.push({ fileName, reason: split.error })
      return
    }
    split.items.forEach((item, itemIndex) => {
      const label = split.items.length > 1 ? `${fileName}（第 ${itemIndex + 1} 个方案）` : fileName
      const checked = validateGroupPackage(item, null)
      if (!checked.ok) {
        result.rejected.push({ fileName: label, reason: checked.error })
        return
      }
      const entry = {
        ...checked.group,
        id: `cls-${fileIndex}-${itemIndex}`,
        sourceFile: fileName,
        isDemo: false,
      }
      if (entry.caseId === caseData.id) result.accepted.push(entry)
      else {
        const other = findSecondaryCase(entry.caseId)
        result.otherCase.push({ ...entry, caseTitle: other ? other.title : entry.caseId })
      }
    })
  })
  result.ok = true
  return result
}

// 示例整班补充小组（每个案例在 3 个课堂示例小组之外再补 2 组，共 5 组）
const EXTRA_SAMPLE_GROUPS = {
  'junior-purchase': [
    {
      groupName: '示例四组 · 18 斤未过分界点',
      params: { quantity: 18, budget: 90 },
      assumptions: '报名人数减少，采购量降到 18 斤，预算同步调整为 90 元。',
      modelDesc: '甲 4q；乙 3q + 30；丙在 q ≤ 20 时为 3.6q',
      evidence: '分别代入 18 斤计算三家总价，并与 90 元预算比较。',
      conclusion: '采购量未超过 20 斤时，丙批发仍按 3.6 元每斤计价，需要重新比较三家总价。',
    },
    {
      groupName: '示例五组 · 35 斤预算 130 元',
      params: { quantity: 35, budget: 130 },
      assumptions: '考虑活动后留作分享，采购量提高到 35 斤，预算设为 130 元。',
      modelDesc: '甲 4q；乙 3q + 30；丙 72 + 2(q − 20)',
      evidence: '列出 35 斤时三家总价及与 130 元预算的差额。',
      conclusion: '采购量较大时分段优惠更明显，建议同时写明预算余量与备选商家。',
    },
  ],
  'junior-water': [
    {
      groupName: '示例四组 · 18 吨临界基线',
      params: { usage: 18, saving: 3, budget: 60 },
      assumptions: '以恰好处于第一阶梯上限的 18 吨为基线，计划每月节水 3 吨。',
      modelDesc: '按三档阶梯单价分段累计水费',
      evidence: '分别计算节水前后的月水费与所在阶梯。',
      conclusion: '基线恰在 18 吨分界点时，节水只影响第一阶梯单价部分，需说明分界点归属。',
    },
    {
      groupName: '示例五组 · 40 吨高用水节水 10 吨',
      params: { usage: 40, saving: 10, budget: 150 },
      assumptions: '模拟高用水家庭 40 吨，计划通过多项措施每月节水 10 吨。',
      modelDesc: '按三档阶梯单价分段累计水费',
      evidence: '对照节水前后跨越的阶梯与均价变化。',
      conclusion: '节水 10 吨会跨过 30 吨分界点，节省金额由不同阶梯单价共同决定。',
    },
  ],
  'junior-commute': [
    {
      groupName: '示例四组 · 6 公里远距离对照',
      params: { distance: 6, busWait: 5, deadline: 30 },
      assumptions: '家校距离按 6 公里计，候车取 5 分钟，到校时限放宽到 30 分钟。',
      modelDesc: '步行 12d；骑行 4 + 4d；公交 6 + w + 2.5d',
      evidence: '比较三种方式在 6 公里处的总耗时与时限余量。',
      conclusion: '距离较远时各方式耗时差距扩大，结论仍取决于候车时间的取值。',
    },
    {
      groupName: '示例五组 · 2.5 公里近距离步行',
      params: { distance: 2.5, busWait: 4, deadline: 25 },
      assumptions: '家校距离只有 2.5 公里，候车按平均 4 分钟估计。',
      modelDesc: '步行 12d；骑行 4 + 4d；公交 6 + w + 2.5d',
      evidence: '比较近距离下步行与公交的总耗时。',
      conclusion: '近距离时步行与公交的差距缩小，取车停放和候车等固定时间影响更大。',
    },
  ],
  'senior-tide': [
    {
      groupName: '示例四组 · 峰值时刻提前试算',
      params: { mean: 2.2, amplitude: 0.8, period: 12.4, peak: 3.5, windowStart: 19, windowEnd: 23, threshold: 2 },
      assumptions: '根据前几次观测，尝试把峰值时刻提前到 3.5 时。',
      modelDesc: 'h(t) = 2.2 + 0.8·cos(2π(t − 3.5) / 12.4)',
      evidence: '对照拟合点与留作检验的两个时刻的「预测减观测」。',
      conclusion: '峰值时刻前移会改变傍晚低于 2.0 m 的起始时间，需要用检验点复核。',
    },
    {
      groupName: '示例五组 · 低振幅保守窗口',
      params: { mean: 2.1, amplitude: 0.7, period: 12.4, peak: 4, windowStart: 19, windowEnd: 23, threshold: 2 },
      assumptions: '考虑当日潮差偏小，适当降低平均潮高与振幅。',
      modelDesc: 'h(t) = 2.1 + 0.7·cos(2π(t − 4) / 12.4)',
      evidence: '统计活动时段内低于 2.0 m 的采样点数量。',
      conclusion: '振幅偏小时潮高整体变化平缓，可开展活动的时段需要结合安全线重新判断。',
    },
  ],
  'senior-growth': [
    {
      groupName: '示例四组 · 起始量 110 次对照',
      params: { y0: 110, k: 62, r: 23, forecastAt: 10 },
      assumptions: '起始阅读量按 110 次计，观察时刻设在 10 小时。',
      modelDesc: '线性 110 + 62t；指数 110×(1 + 23%)^t',
      evidence: '比较两类模型在检验点上的「预测减观测」。',
      conclusion: '起始量偏低会同时影响两类模型，需结合 0 小时附近的观测讨论。',
    },
    {
      groupName: '示例五组 · 平缓增长率试算',
      params: { y0: 120, k: 55, r: 18, forecastAt: 12 },
      assumptions: '假设转发扩散较慢，取较小的线性增量与指数增长率。',
      modelDesc: '线性 120 + 55t；指数 120×(1 + 18%)^t',
      evidence: '对照 8–10 小时检验点的偏差方向。',
      conclusion: '增长率偏小时后期估计会低于观测，可用来讨论参数对检验点偏差的影响。',
    },
  ],
  'senior-cooling': [
    {
      groupName: '示例四组 · 初始水温 88 °C',
      params: { t0: 88, k: 0.026, m: 1.3, forecastAt: 50, tEnv: 22 },
      assumptions: '倒水后静置片刻再开始计时，初始水温按 88 °C 记录。',
      modelDesc: '牛顿 22 + (88 − 22)e^(−0.026t)；线性 88 − 1.3t',
      evidence: '对照最后 3 组留作检验的测温记录。',
      conclusion: '初始水温取值会影响整条曲线，需要说明计时起点的测量方式。',
    },
    {
      groupName: '示例五组 · 偏慢冷却系数',
      params: { t0: 90, k: 0.02, m: 1.1, forecastAt: 45, tEnv: 22 },
      assumptions: '杯口半掩散热较慢，认为冷却系数偏小。',
      modelDesc: '牛顿 22 + (90 − 22)e^(−0.02t)；线性 90 − 1.1t',
      evidence: '比较牛顿与线性模型在检验点上的偏差。',
      conclusion: '冷却系数偏小时水温下降更慢，进入适口区的时刻会被估计得偏晚。',
    },
  ],
}

// 生成「示例整班（5 组）」：3 个课堂示例小组 + 2 个补充示例小组，全部经过同一校验器
export function buildSampleClass(caseId) {
  const caseData = findSecondaryCase(caseId)
  if (!caseData) return []
  const demos = getDemoGroups(caseId).map((g) => ({
    schema: GROUP_SCHEMA,
    groupName: g.groupName,
    caseId,
    caseVersion: caseData.version || '1',
    params: { ...g.params },
    assumptions: g.assumptions || '',
    modelDesc: g.modelDesc || '',
    evidence: g.evidence || '',
    conclusion: g.conclusion || '',
  }))
  const extras = (EXTRA_SAMPLE_GROUPS[caseId] || []).map((g) => ({
    schema: GROUP_SCHEMA,
    caseId,
    caseVersion: caseData.version || '1',
    modelDesc: '',
    evidence: '',
    ...g,
    params: { ...g.params },
  }))
  return [...demos, ...extras].map((pkg, idx) => ({
    name: `示例整班-第${idx + 1}组.json`,
    text: JSON.stringify(pkg, null, 2),
  }))
}

function statsText(stats, unit) {
  if (!stats || stats.meanAbs === null || stats.meanAbs === undefined) return '—'
  return `${num(stats.meanAbs)}${unit}（${stats.count} 点）`
}

function pointsText(stats, unit, prefix = 't') {
  if (!stats || !stats.points || !stats.points.length) return '—'
  return stats.points.map((pt) => `${prefix}=${num(pt.t)}: ${signed(pt.diff, unit)}`).join('；')
}

// 为单个对照结果整理矩阵单元格（客观读数，不含评分）
function describeRow(caseData, item) {
  const unit = caseData.unit || ''
  switch (caseData.id) {
    case 'senior-tide':
      return {
        fitText: statsText(item.fitStats, ' m'),
        holdoutText: `平均 ${statsText(item.holdoutStats, ' m')}；${pointsText(item.holdoutStats, ' m')}`,
      }
    case 'senior-growth':
      return {
        fitText: `线性 ${statsText(item.linFit, ' 次')}；指数 ${statsText(item.expFit, ' 次')}`,
        holdoutText: `线性 平均 ${statsText(item.linHoldout, ' 次')}，${pointsText(item.linHoldout, ' 次')}；指数 平均 ${statsText(item.expHoldout, ' 次')}，${pointsText(item.expHoldout, ' 次')}`,
      }
    case 'senior-cooling':
      return {
        fitText: `牛顿 ${statsText(item.newtonFit, ' °C')}；线性 ${statsText(item.linearFit, ' °C')}`,
        holdoutText: `牛顿 平均 ${statsText(item.newtonHoldout, ' °C')}，${pointsText(item.newtonHoldout, ' °C')}；线性 平均 ${statsText(item.linearHoldout, ' °C')}，${pointsText(item.linearHoldout, ' °C')}`,
      }
    case 'junior-commute':
      return {
        fitText: item.fitStats && item.fitStats.count ? `公交模型 ${statsText(item.fitStats, ' 分钟')}` : '本案例无拟合点',
        holdoutText: item.holdoutStats && item.holdoutStats.count
          ? `平均 ${statsText(item.holdoutStats, ' 分钟')}；${pointsText(item.holdoutStats, ' 分钟', '第').replace(/第=/g, '第 ')} 次`
          : '—',
      }
    case 'junior-purchase': {
      const main = item.metrics.find((m) => m.highlight) || item.metrics[0]
      return {
        fitText: '本案例无拟合点（方案费用核算）',
        holdoutText: main ? main.value : '—',
        holdoutLabel: '三方案费用与预算差',
      }
    }
    case 'junior-water': {
      const saved = item.metrics.find((m) => m.label === '月度节省水费')
      const after = item.metrics.find((m) => m.highlight)
      return {
        fitText: '本案例无拟合点（阶梯水费核算）',
        holdoutText: [after ? after.label + ' ' + after.value : '', saved ? '节省 ' + saved.value : ''].filter(Boolean).join('；') || '—',
        holdoutLabel: '节水前后水费核算',
      }
    }
    default:
      return { fitText: '—', holdoutText: unit }
  }
}

export function holdoutColumnLabel(caseId) {
  if (caseId === 'junior-purchase') return '三方案费用与预算差'
  if (caseId === 'junior-water') return '节水前后水费核算'
  if (caseId === 'junior-commute') return '对照记录平均绝对偏差 / 有符号差'
  return '检验点平均绝对偏差 / 「预测减观测」'
}

export function fitColumnLabel(caseId) {
  if (caseId === 'junior-purchase' || caseId === 'junior-water') return '拟合读数'
  return '拟合点平均绝对偏差'
}

// 生成客观整班矩阵：每行一个小组，保持导入顺序，不排序、不评分
export function buildClassMatrix(caseId, groups) {
  const caseData = findSecondaryCase(caseId)
  if (!caseData || !Array.isArray(groups)) return []
  const compared = computeGroupComparison(caseData, groups)
  return compared.map((item, index) => {
    const desc = describeRow(caseData, item)
    const g = item.group
    return {
      id: g.id || `row-${index}`,
      index,
      groupName: g.groupName,
      sourceFile: g.sourceFile || '',
      paramText: (item.paramChips || []).join('，'),
      formulaText: item.formulaText || '',
      fitText: desc.fitText,
      holdoutText: desc.holdoutText,
      assumptionSnippet: snippet(g.assumptions),
      conclusionSnippet: snippet(g.conclusion),
      assumptions: g.assumptions || '',
      conclusion: g.conclusion || '',
      modelDesc: g.modelDesc || '',
      evidence: g.evidence || '',
      group: g,
    }
  })
}

function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
}

// 导出整班汇总 CSV（带 UTF-8 BOM，便于表格软件直接打开中文）
export function formatClassCsv(caseId, rows) {
  const caseData = findSecondaryCase(caseId)
  if (!caseData) return ''
  const header = [
    '序号',
    '小组名称',
    '来源文件',
    '关键参数',
    '模型表达式',
    fitColumnLabel(caseId),
    holdoutColumnLabel(caseId),
    '核心假设',
    '检验依据',
    '小组结论',
  ]
  const lines = [header.map(csvCell).join(',')]
  for (const row of rows || []) {
    lines.push([
      row.index + 1,
      row.groupName,
      row.sourceFile,
      row.paramText,
      row.formulaText,
      row.fitText,
      row.holdoutText,
      row.assumptions,
      row.evidence,
      row.conclusion,
    ].map(csvCell).join(','))
  }
  lines.push('')
  lines.push(csvCell('说明：本表按导入顺序并列呈现各组客观读数与文字记录，不作评分或排序。'))
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

// 导出整班讲评 Markdown（客观并列，不含评分或排名）
export function formatClassMarkdown(caseId, rows, extra = {}) {
  const caseData = findSecondaryCase(caseId)
  if (!caseData) return ''
  const list = rows || []
  const lines = [
    `# 整班建模方案客观汇总：${caseData.title}`,
    '',
    `- 案例标识：${caseData.id}`,
    `- 汇总小组数：${list.length} 组`,
    '- 说明：本汇总按导入顺序并列呈现各组参数、客观读数、残差与文字记录，不作评分或排序。',
  ]
  if (extra.otherCaseCount) lines.push(`- 另有 ${extra.otherCaseCount} 个方案属于其他案例，未计入本表。`)
  if (extra.rejectedCount) lines.push(`- 另有 ${extra.rejectedCount} 个文件未能通过校验，未计入本表。`)
  lines.push('', '## 一、参数与客观读数一览', '')
  lines.push(`| 序号 | 小组 | 关键参数 | ${fitColumnLabel(caseId)} | ${holdoutColumnLabel(caseId)} |`)
  lines.push('| --- | --- | --- | --- | --- |')
  const cell = (text) => String(text || '—').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
  for (const row of list) {
    lines.push(`| ${row.index + 1} | ${cell(row.groupName)} | ${cell(row.paramText)} | ${cell(row.fitText)} | ${cell(row.holdoutText)} |`)
  }
  lines.push('', '## 二、假设、检验依据与结论并列记录', '')
  for (const row of list) {
    lines.push(`### ${row.index + 1}. ${row.groupName}`, '')
    lines.push(`- 模型描述：${row.modelDesc || '（未填写）'}`)
    lines.push(`- 核心假设：${row.assumptions || '（未填写）'}`)
    lines.push(`- 检验依据：${row.evidence || '（未填写）'}`)
    lines.push(`- 小组结论：${row.conclusion || '（未填写）'}`)
    lines.push('')
  }
  lines.push('## 三、课堂讲评讨论提示', '')
  lines.push('- 各组的参数取值分别依据了哪些数据或假设？')
  lines.push('- 检验点上的「预测减观测」是偏高还是偏低，可能与哪条假设有关？')
  lines.push('- 各组结论的适用条件有什么不同，回到原问题时应如何说明？')
  return lines.join('\n') + '\n'
}

// 把小组还原成 compareData 规范的方案包对象
export function toGroupPackage(group) {
  return {
    schema: GROUP_SCHEMA,
    groupName: group.groupName,
    caseId: group.caseId,
    caseVersion: group.caseVersion || '1',
    params: { ...(group.params || {}) },
    assumptions: group.assumptions || '',
    modelDesc: group.modelDesc || '',
    evidence: group.evidence || '',
    conclusion: group.conclusion || '',
  }
}

// 所选 2–4 组的对比包 JSON（groups 数组；对比台当前按单个方案对象逐个导入）
export function buildCompareBundle(caseId, groups) {
  const list = Array.isArray(groups) ? groups : []
  return {
    schema: COMPARE_HANDOFF_SCHEMA,
    groupSchema: GROUP_SCHEMA,
    caseId,
    exportedAt: new Date().toISOString().slice(0, 10),
    note: '教师备课台送往多组同屏对比台的小组方案包；对比台「导入小组 JSON」按单个方案对象导入。',
    groups: list.map(toGroupPackage),
  }
}

export function validateCompareSelection(count) {
  if (count < MIN_COMPARE_SELECTION) return { ok: false, error: `请先勾选 ${MIN_COMPARE_SELECTION}–${MAX_COMPARE_SELECTION} 个小组（当前 ${count} 个）。` }
  if (count > MAX_COMPARE_SELECTION) return { ok: false, error: `多组同屏对比台最多同时展示 ${MAX_COMPARE_SELECTION} 个小组，请取消部分勾选（当前 ${count} 个）。` }
  return { ok: true, error: '' }
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

// 写入对比台交接记录（localStorage）；存储不可用时返回 false
export function saveCompareHandoff(caseId, groups, storage) {
  const store = resolveStorage(storage)
  if (!store) return false
  try {
    store.setItem(COMPARE_HANDOFF_KEY, JSON.stringify({ ...buildCompareBundle(caseId, groups), savedAt: new Date().toISOString() }))
    return true
  } catch {
    return false
  }
}

export function loadCompareHandoff(storage) {
  const store = resolveStorage(storage)
  if (!store) return null
  try {
    const raw = store.getItem(COMPARE_HANDOFF_KEY)
    if (!raw) return null
    const obj = JSON.parse(raw)
    if (!obj || obj.schema !== COMPARE_HANDOFF_SCHEMA || !Array.isArray(obj.groups)) return null
    return obj
  } catch {
    return null
  }
}

export const CLASS_MATRIX_CASE_IDS = SECONDARY_CASES.map((c) => c.id)
