// 中学小数据探索与多模型对照工坊：纯前端离线计算核心（无 DOM 依赖）
// 所有计算只提供客观读数（预测值、预测减观测、平均绝对偏差与外推标记），绝不自动判定「最佳模型」。

export const MAX_ROWS = 50
export const STORAGE_KEY = 'mmg_secondary_explorer_v1'

export const MODEL_FAMILIES = [
  {
    id: 'linear',
    name: '一次线性',
    formulaText: 'y = a·x + b',
    strokeClass: 'sde-line-linear',
    colorLight: '#07695f',
    colorDark: '#2dd4bf',
    dash: '',
    params: [
      { key: 'a', label: '斜率 a' },
      { key: 'b', label: '截距 b' },
    ],
  },
  {
    id: 'piecewise',
    name: '分段折线',
    formulaText: 'x ≤ x₀: y₀ + k₁(x - x₀)；x > x₀: y₀ + k₂(x - x₀)',
    strokeClass: 'sde-line-piecewise',
    colorLight: '#c2410c',
    colorDark: '#fb923c',
    dash: '7 4',
    params: [
      { key: 'x0', label: '转折点 x₀' },
      { key: 'y0', label: '转折处 y₀' },
      { key: 'k1', label: '左段斜率 k₁' },
      { key: 'k2', label: '右段斜率 k₂' },
    ],
  },
  {
    id: 'quadratic',
    name: '二次函数',
    formulaText: 'y = a·(x - h)² + c',
    strokeClass: 'sde-line-quadratic',
    colorLight: '#4f46e5',
    colorDark: '#818cf8',
    dash: '10 4 2 4',
    params: [
      { key: 'a', label: '开口系数 a' },
      { key: 'h', label: '顶点横坐标 h' },
      { key: 'c', label: '顶点纵坐标 c' },
    ],
  },
  {
    id: 'exponential',
    name: '指数增长',
    formulaText: 'y = y₀·(1 + r)^x',
    strokeClass: 'sde-line-exponential',
    colorLight: '#9333ea',
    colorDark: '#c084fc',
    dash: '2 4',
    params: [
      { key: 'y0', label: '初始值 y₀' },
      { key: 'r', label: '增长率 r' },
    ],
  },
]

export const MODEL_FAMILY_MAP = Object.fromEntries(MODEL_FAMILIES.map((m) => [m.id, m]))

// 3 组中学生活教学数据集（明确标注为教学数据集）
export const EXPLORER_DATASETS = [
  {
    id: 'temperature',
    title: '一天气温变化',
    badge: '教学数据集',
    gradeHint: '初中 / 高中通用',
    description: '某晴日每隔 2 小时记录的气温变化（教学数据集），适合对比二次函数、分段折线与一次线性在上升段与回落段的表现。',
    xLabel: '时刻 (小时)',
    yLabel: '气温 (°C)',
    defaultQueryX: 15,
    defaultActiveModels: ['quadratic', 'piecewise'],
    defaultParams: {
      linear: { a: 0.35, b: 14.5 },
      piecewise: { x0: 14, y0: 26.0, k1: 1.4, k2: -1.3 },
      quadratic: { a: -0.14, h: 14, c: 26.0 },
      exponential: { y0: 14.0, r: 0.02 },
    },
    rows: [
      { id: 't1', x: 0, y: 14.2, holdout: false },
      { id: 't2', x: 2, y: 13.0, holdout: false },
      { id: 't3', x: 4, y: 12.1, holdout: false },
      { id: 't4', x: 6, y: 12.8, holdout: false },
      { id: 't5', x: 8, y: 16.5, holdout: false },
      { id: 't6', x: 10, y: 20.8, holdout: false },
      { id: 't7', x: 12, y: 24.4, holdout: false },
      { id: 't8', x: 14, y: 26.2, holdout: true },
      { id: 't9', x: 16, y: 25.1, holdout: false },
      { id: 't10', x: 18, y: 22.0, holdout: false },
      { id: 't11', x: 20, y: 18.6, holdout: true },
      { id: 't12', x: 22, y: 16.0, holdout: false },
    ],
  },
  {
    id: 'express',
    title: '快递重量与运费',
    badge: '教学数据集',
    gradeHint: '初中 · 分段计费对照',
    description: '同省快递不同包裹重量对应的计费记录（教学数据集），在 5 kg 附近存在续重单价变化，适合对照分段折线与一次线性。',
    xLabel: '重量 (kg)',
    yLabel: '运费 (元)',
    defaultQueryX: 12,
    defaultActiveModels: ['linear', 'piecewise'],
    defaultParams: {
      linear: { a: 3.1, b: 8.5 },
      piecewise: { x0: 5, y0: 26.0, k1: 4.0, k2: 2.5 },
      quadratic: { a: -0.1, h: 12, c: 39.0 },
      exponential: { y0: 10.0, r: 0.15 },
    },
    rows: [
      { id: 'e1', x: 0.5, y: 10.0, holdout: false },
      { id: 'e2', x: 1.0, y: 10.0, holdout: false },
      { id: 'e3', x: 1.5, y: 12.0, holdout: false },
      { id: 'e4', x: 2.0, y: 14.0, holdout: false },
      { id: 'e5', x: 3.0, y: 18.0, holdout: false },
      { id: 'e6', x: 4.0, y: 22.0, holdout: false },
      { id: 'e7', x: 5.0, y: 26.0, holdout: false },
      { id: 'e8', x: 6.0, y: 28.5, holdout: true },
      { id: 'e9', x: 7.5, y: 32.5, holdout: false },
      { id: 'e10', x: 9.0, y: 36.0, holdout: true },
      { id: 'e11', x: 10.0, y: 38.5, holdout: false },
    ],
  },
  {
    id: 'spring',
    title: '弹簧挂重与伸长',
    badge: '教学数据集',
    gradeHint: '初中 / 高中 · 线性边界与检验',
    description: '轻质弹簧悬挂不同质量砝码后的总长度记录（教学数据集），后两个较重砝码留作检验，可观察超出弹性限度后的偏离。',
    xLabel: '质量 (g)',
    yLabel: '长度 (cm)',
    defaultQueryX: 400,
    defaultActiveModels: ['linear', 'quadratic'],
    defaultParams: {
      linear: { a: 0.02, b: 12.0 },
      piecewise: { x0: 250, y0: 17.0, k1: 0.02, k2: 0.048 },
      quadratic: { a: 0.00005, h: 0, c: 12.0 },
      exponential: { y0: 12.0, r: 0.0015 },
    },
    rows: [
      { id: 's1', x: 0, y: 12.0, holdout: false },
      { id: 's2', x: 50, y: 13.0, holdout: false },
      { id: 's3', x: 100, y: 14.1, holdout: false },
      { id: 's4', x: 150, y: 15.0, holdout: false },
      { id: 's5', x: 200, y: 16.1, holdout: false },
      { id: 's6', x: 250, y: 17.0, holdout: false },
      { id: 's7', x: 300, y: 18.9, holdout: true },
      { id: 's8', x: 350, y: 21.8, holdout: true },
    ],
  },
]

export function findDataset(id) {
  return EXPLORER_DATASETS.find((d) => d.id === id) || EXPLORER_DATASETS[0]
}

export function cleanNumber(value, digits = 4) {
  if (!Number.isFinite(value)) return null
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  return Object.is(rounded, -0) ? 0 : rounded
}

export function formatNumber(value, digits = 2) {
  if (!Number.isFinite(value)) return '—'
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  const clean = Object.is(rounded, -0) ? 0 : rounded
  return String(clean)
}

export function formatSigned(value, digits = 2) {
  if (!Number.isFinite(value)) return '—'
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  const clean = Object.is(rounded, -0) ? 0 : rounded
  return clean > 0 ? '+' + clean : String(clean)
}

// 4 类数学模型求值器：对非有限输入与溢出严格兜底，返回有限数值或 null
export function evaluateModel(familyId, params, x) {
  if (!Number.isFinite(x) || !params || typeof params !== 'object') return null
  let result = NaN
  switch (familyId) {
    case 'linear': {
      const a = Number(params.a)
      const b = Number(params.b)
      if (!Number.isFinite(a) || !Number.isFinite(b)) return null
      result = a * x + b
      break
    }
    case 'piecewise': {
      const x0 = Number(params.x0)
      const y0 = Number(params.y0)
      const k1 = Number(params.k1)
      const k2 = Number(params.k2)
      if (![x0, y0, k1, k2].every(Number.isFinite)) return null
      result = x <= x0 ? y0 + k1 * (x - x0) : y0 + k2 * (x - x0)
      break
    }
    case 'quadratic': {
      const a = Number(params.a)
      const h = Number(params.h)
      const c = Number(params.c)
      if (![a, h, c].every(Number.isFinite)) return null
      const dx = x - h
      result = a * dx * dx + c
      break
    }
    case 'exponential': {
      const y0 = Number(params.y0)
      const r = Number(params.r)
      if (!Number.isFinite(y0) || !Number.isFinite(r)) return null
      const base = 1 + r
      if (base <= 0) return null
      // 防止指数溢出导致 SVG 崩溃或 NaN
      if (Math.abs(x) > 5000) return null
      result = y0 * Math.pow(base, x)
      break
    }
    default:
      return null
  }
  if (!Number.isFinite(result) || Math.abs(result) > 1e12) return null
  return result
}

export function formatModelEquation(familyId, params) {
  if (!params) return ''
  const f = (v, d = 3) => formatNumber(Number(v), d)
  switch (familyId) {
    case 'linear': {
      const b = Number(params.b)
      const sign = Number.isFinite(b) && b < 0 ? ' - ' + f(Math.abs(b)) : ' + ' + f(b)
      return `y = ${f(params.a)}x${sign}`
    }
    case 'piecewise':
      return `x ≤ ${f(params.x0)}: ${f(params.y0)} + ${f(params.k1)}(x - ${f(params.x0)})；x > ${f(params.x0)}: ${f(params.y0)} + ${f(params.k2)}(x - ${f(params.x0)})`
    case 'quadratic': {
      const h = Number(params.h)
      const c = Number(params.c)
      const hPart = Number.isFinite(h) && h === 0 ? 'x²' : h < 0 ? `(x + ${f(Math.abs(h))})²` : `(x - ${f(h)})²`
      const cSign = Number.isFinite(c) && c < 0 ? ' - ' + f(Math.abs(c)) : ' + ' + f(c)
      return `y = ${f(params.a, 5)}·${hPart}${cSign}`
    }
    case 'exponential':
      return `y = ${f(params.y0)}·(1 ${Number(params.r) < 0 ? '- ' + f(Math.abs(params.r), 4) : '+ ' + f(params.r, 4)})^x`
    default:
      return ''
  }
}

function parseStrictFinite(raw) {
  if (raw == null) return NaN
  const cleaned = String(raw).trim().replace(/^["']|["']$/g, '')
  if (!cleaned) return NaN
  const value = Number(cleaned)
  return Number.isFinite(value) ? value : NaN
}

function parseHoldoutCell(raw) {
  if (raw == null) return false
  const text = String(raw).trim().toLowerCase()
  return ['1', 'true', 'yes', 'y', 'holdout', '检验', '留作检验'].includes(text)
}

function splitDelimitedLine(line) {
  if (line.includes('\t')) return line.split('\t').map((s) => s.trim())
  if (line.includes(',') || line.includes('，')) return line.split(/[,，]/).map((s) => s.trim())
  if (line.includes(';')) return line.split(';').map((s) => s.trim())
  return line.trim().split(/\s+/)
}

// 解析粘贴的 CSV / TSV / 空格分列文本（2 列 x, y，可选第 3 列表示留作检验）
export function parseDelimitedData(text, options = {}) {
  const maxRows = Number.isInteger(options.maxRows) && options.maxRows > 0 ? options.maxRows : MAX_ROWS
  const rawText = String(text ?? '')
  const rawLines = rawText.split(/\r?\n/)
  const nonEmpty = []
  rawLines.forEach((line, index) => {
    const trimmed = line.trim()
    if (trimmed) nonEmpty.push({ lineNumber: index + 1, text: trimmed })
  })

  if (nonEmpty.length === 0) {
    return { ok: false, rows: [], xLabel: null, yLabel: null, errors: ['未检测到有效数据，请输入至少 2 行两列数值（例如：x, y）。'], warnings: [], capped: false }
  }

  let xLabel = null
  let yLabel = null
  let startIndex = 0
  const firstParts = splitDelimitedLine(nonEmpty[0].text)
  if (firstParts.length >= 2) {
    const x0 = parseStrictFinite(firstParts[0])
    const y0 = parseStrictFinite(firstParts[1])
    if (!Number.isFinite(x0) && !Number.isFinite(y0)) {
      xLabel = firstParts[0].slice(0, 32) || null
      yLabel = firstParts[1].slice(0, 32) || null
      startIndex = 1
    }
  }

  const rows = []
  const errors = []
  const warnings = []
  let capped = false

  for (let i = startIndex; i < nonEmpty.length; i++) {
    const { lineNumber, text: lineText } = nonEmpty[i]
    const parts = splitDelimitedLine(lineText)
    if (parts.length < 2) {
      errors.push(`第 ${lineNumber} 行列数不足（需要至少 2 列：x 与 y）。`)
      continue
    }
    const x = parseStrictFinite(parts[0])
    const y = parseStrictFinite(parts[1])
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      errors.push(`第 ${lineNumber} 行包含非有效数值（"${parts[0]}", "${parts[1]}"）。`)
      continue
    }
    if (rows.length >= maxRows) {
      capped = true
      continue
    }
    rows.push({
      id: `p${rows.length + 1}`,
      x,
      y,
      holdout: parts.length >= 3 ? parseHoldoutCell(parts[2]) : false,
    })
  }

  if (capped) {
    warnings.push(`单次最多支持 ${maxRows} 行数据，已保留前 ${maxRows} 行有效记录。`)
  }

  if (rows.length === 0) {
    if (errors.length === 0) errors.push('未解析到有效的数值行，请检查输入格式。')
    return { ok: false, rows: [], xLabel, yLabel, errors, warnings, capped }
  }

  return {
    ok: errors.length === 0,
    rows,
    xLabel,
    yLabel,
    errors,
    warnings,
    capped,
  }
}

export function rowsToCsv(rows, xLabel = 'x', yLabel = 'y') {
  const header = `${xLabel},${yLabel},留作检验`
  const body = (rows || []).map((r) => `${r.x},${r.y},${r.holdout ? 1 : 0}`)
  return [header, ...body].join('\n')
}

// 计算每个数据点在各启用模型下的预测值、「预测减观测」，以及建模点 / 留作检验点的平均绝对偏差
export function computeModelEvaluation(rows, activeModels, modelParams) {
  const safeRows = Array.isArray(rows) ? rows : []
  const models = Array.isArray(activeModels) ? activeModels.filter((id) => MODEL_FAMILY_MAP[id]) : []

  const pointResults = safeRows.map((row) => {
    const predictions = {}
    const residuals = {}
    for (const modelId of models) {
      const pred = evaluateModel(modelId, modelParams?.[modelId], row.x)
      predictions[modelId] = pred
      residuals[modelId] = pred !== null && Number.isFinite(row.y) ? pred - row.y : null
    }
    return {
      ...row,
      predictions,
      residuals,
    }
  })

  const summary = {}
  for (const modelId of models) {
    let calSum = 0
    let calCount = 0
    let holdSum = 0
    let holdCount = 0
    for (const item of pointResults) {
      const res = item.residuals[modelId]
      if (res === null) continue
      if (item.holdout) {
        holdSum += Math.abs(res)
        holdCount += 1
      } else {
        calSum += Math.abs(res)
        calCount += 1
      }
    }
    summary[modelId] = {
      calibrationCount: calCount,
      calibrationMad: calCount > 0 ? calSum / calCount : null,
      holdoutCount: holdCount,
      holdoutMad: holdCount > 0 ? holdSum / holdCount : null,
    }
  }

  return {
    points: pointResults,
    summary,
    calibrationTotal: safeRows.filter((r) => !r.holdout).length,
    holdoutTotal: safeRows.filter((r) => r.holdout).length,
  }
}

// 检验点 / 查询点分析：判断是否处于观测范围 [xMin, xMax] 之外（外推）
export function analyzeQueryPoint(rows, queryX, activeModels, modelParams) {
  const safeRows = Array.isArray(rows) ? rows.filter((r) => Number.isFinite(r.x)) : []
  const xs = safeRows.map((r) => r.x)
  const xMin = xs.length ? Math.min(...xs) : null
  const xMax = xs.length ? Math.max(...xs) : null
  const validQuery = Number.isFinite(queryX)
  const isExtrapolation = Boolean(validQuery && xMin !== null && xMax !== null && (queryX < xMin || queryX > xMax))
  const predictions = {}
  for (const modelId of activeModels || []) {
    if (!MODEL_FAMILY_MAP[modelId]) continue
    predictions[modelId] = validQuery ? evaluateModel(modelId, modelParams?.[modelId], queryX) : null
  }
  return {
    x: validQuery ? queryX : null,
    xMin,
    xMax,
    isExtrapolation,
    predictions,
  }
}

// 根据当前数据范围自动推算滑块合理区间，避免自定义数据时滑块越界或粒度过粗
export function deriveParameterRanges(rows) {
  const xs = (rows || []).map((r) => r.x).filter(Number.isFinite)
  const ys = (rows || []).map((r) => r.y).filter(Number.isFinite)
  const xMin = xs.length ? Math.min(...xs) : 0
  const xMax = xs.length ? Math.max(...xs) : 10
  const yMin = ys.length ? Math.min(...ys) : 0
  const yMax = ys.length ? Math.max(...ys) : 20
  const xSpan = Math.max(xMax - xMin, 1)
  const ySpan = Math.max(yMax - yMin, 1)
  const slopeScale = Math.max((ySpan / xSpan) * 3, 0.05)
  const quadScale = Math.max((ySpan / (xSpan * xSpan)) * 4, 0.0002)

  const roundStep = (span) => {
    const raw = span / 200
    const exp = Math.floor(Math.log10(Math.max(raw, 1e-8)))
    const base = 10 ** exp
    const frac = raw / base
    const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10
    return cleanNumber(nice * base, 6) || 0.01
  }

  return {
    linear: {
      a: { min: cleanNumber(-slopeScale, 4), max: cleanNumber(slopeScale, 4), step: roundStep(slopeScale * 2) },
      b: { min: cleanNumber(yMin - ySpan, 2), max: cleanNumber(yMax + ySpan, 2), step: roundStep(ySpan * 3) },
    },
    piecewise: {
      x0: { min: cleanNumber(xMin, 2), max: cleanNumber(xMax, 2), step: roundStep(xSpan) },
      y0: { min: cleanNumber(yMin - ySpan * 0.5, 2), max: cleanNumber(yMax + ySpan * 0.5, 2), step: roundStep(ySpan * 2) },
      k1: { min: cleanNumber(-slopeScale, 4), max: cleanNumber(slopeScale, 4), step: roundStep(slopeScale * 2) },
      k2: { min: cleanNumber(-slopeScale, 4), max: cleanNumber(slopeScale, 4), step: roundStep(slopeScale * 2) },
    },
    quadratic: {
      a: { min: cleanNumber(-quadScale, 6), max: cleanNumber(quadScale, 6), step: roundStep(quadScale * 2) },
      h: { min: cleanNumber(xMin - xSpan * 0.5, 2), max: cleanNumber(xMax + xSpan * 0.5, 2), step: roundStep(xSpan * 2) },
      c: { min: cleanNumber(yMin - ySpan * 0.5, 2), max: cleanNumber(yMax + ySpan * 0.5, 2), step: roundStep(ySpan * 2) },
    },
    exponential: {
      y0: { min: cleanNumber(Math.min(0, yMin - ySpan * 0.5), 2), max: cleanNumber(Math.max(yMax * 1.5, 10), 2), step: roundStep(Math.max(yMax, 10)) },
      r: { min: -0.5, max: 0.8, step: 0.005 },
    },
  }
}

// 为自定义数据生成一套温和的初始参数（基于数据范围的简单中点，不做自动拟合/择优）
export function initialParamsForRows(rows) {
  const xs = (rows || []).map((r) => r.x).filter(Number.isFinite)
  const ys = (rows || []).map((r) => r.y).filter(Number.isFinite)
  if (!xs.length || !ys.length) {
    return {
      linear: { a: 1, b: 0 },
      piecewise: { x0: 5, y0: 5, k1: 1, k2: 1 },
      quadratic: { a: 0, h: 5, c: 5 },
      exponential: { y0: 1, r: 0.05 },
    }
  }
  const xMin = Math.min(...xs)
  const xMax = Math.max(...xs)
  const yMin = Math.min(...ys)
  const yMax = Math.max(...ys)
  const xMid = cleanNumber((xMin + xMax) / 2, 2)
  const yMid = cleanNumber((yMin + yMax) / 2, 2)
  const sorted = [...rows].filter((r) => Number.isFinite(r.x) && Number.isFinite(r.y)).sort((a, b) => a.x - b.x)
  const firstPt = sorted[0]
  const lastPt = sorted[sorted.length - 1]
  const spanX = Math.max(xMax - xMin, 1)
  const approxSlope = cleanNumber((lastPt.y - firstPt.y) / spanX, 3)
  return {
    linear: { a: approxSlope, b: cleanNumber(firstPt.y - approxSlope * firstPt.x, 2) },
    piecewise: { x0: xMid, y0: yMid, k1: approxSlope, k2: cleanNumber(approxSlope * 0.6, 3) },
    quadratic: { a: 0, h: xMid, c: yMid },
    exponential: { y0: cleanNumber(Math.max(yMin, 1), 2), r: 0.05 },
  }
}

// 导出 Markdown 实验记录（纯客观数据与学生记录，不输出自动评判结论）
export function buildExplorerMarkdown(state) {
  const {
    datasetTitle = '自定义小数据',
    isBuiltIn = false,
    xLabel = 'x',
    yLabel = 'y',
    rows = [],
    activeModels = [],
    modelParams = {},
    queryX = null,
    studentNote = '',
  } = state || {}

  const evaluation = computeModelEvaluation(rows, activeModels, modelParams)
  const queryInfo = analyzeQueryPoint(rows, queryX, activeModels, modelParams)
  const lines = []

  lines.push(`# 小数据探索与模型对照实验记录`)
  lines.push('')
  lines.push(`- 数据集：${datasetTitle}${isBuiltIn ? '（教学数据集）' : '（自定义数据）'}`)
  lines.push(`- 变量：横轴 ${xLabel}，纵轴 ${yLabel}`)
  lines.push(`- 数据规模：共 ${rows.length} 行（建模数据 ${evaluation.calibrationTotal} 行，留作检验 ${evaluation.holdoutTotal} 行）`)
  lines.push('')

  lines.push('## 一、当前参与对照的模型与参数')
  lines.push('')
  if (activeModels.length === 0) {
    lines.push('（当前未启用任何模型）')
  } else {
    for (const modelId of activeModels) {
      const fam = MODEL_FAMILY_MAP[modelId]
      if (!fam) continue
      lines.push(`- **${fam.name}**：` + '`' + formatModelEquation(modelId, modelParams[modelId]) + '`')
    }
  }
  lines.push('')

  lines.push('## 二、建模点与留作检验点的平均绝对偏差（客观对照）')
  lines.push('')
  lines.push('| 模型 | 建模点数量 | 建模点平均绝对偏差 | 留作检验点数量 | 留作检验点平均绝对偏差 |')
  lines.push('| --- | ---: | ---: | ---: | ---: |')
  for (const modelId of activeModels) {
    const fam = MODEL_FAMILY_MAP[modelId]
    const s = evaluation.summary[modelId]
    if (!fam || !s) continue
    lines.push(`| ${fam.name} | ${s.calibrationCount} | ${formatNumber(s.calibrationMad, 3)} | ${s.holdoutCount} | ${formatNumber(s.holdoutMad, 3)} |`)
  }
  lines.push('')

  lines.push('## 三、逐点观测、预测与「预测减观测」')
  lines.push('')
  const headerCols = [xLabel, `观测 ${yLabel}`, '分组']
  for (const modelId of activeModels) {
    const fam = MODEL_FAMILY_MAP[modelId]
    if (!fam) continue
    headerCols.push(`${fam.name}预测`, `${fam.name}(预测减观测)`)
  }
  lines.push('| ' + headerCols.join(' | ') + ' |')
  lines.push('| ' + headerCols.map(() => '---').join(' | ') + ' |')
  for (const pt of evaluation.points) {
    const rowCols = [formatNumber(pt.x, 3), formatNumber(pt.y, 3), pt.holdout ? '留作检验' : '建模数据']
    for (const modelId of activeModels) {
      if (!MODEL_FAMILY_MAP[modelId]) continue
      rowCols.push(formatNumber(pt.predictions[modelId], 3), formatSigned(pt.residuals[modelId], 3))
    }
    lines.push('| ' + rowCols.join(' | ') + ' |')
  }
  lines.push('')

  if (queryInfo.x !== null) {
    lines.push('## 四、查询点读数')
    lines.push('')
    const rangeTag = queryInfo.isExtrapolation
      ? `外推（超出当前观测区间 [${formatNumber(queryInfo.xMin, 3)}, ${formatNumber(queryInfo.xMax, 3)}]）`
      : `内插（位于当前观测区间 [${formatNumber(queryInfo.xMin, 3)}, ${formatNumber(queryInfo.xMax, 3)}] 内）`
    lines.push(`- 查询横坐标：${xLabel} = ${formatNumber(queryInfo.x, 3)}（${rangeTag}）`)
    for (const modelId of activeModels) {
      const fam = MODEL_FAMILY_MAP[modelId]
      if (!fam) continue
      lines.push(`- ${fam.name} 预测值：${formatNumber(queryInfo.predictions[modelId], 3)}`)
    }
    lines.push('')
  }

  lines.push('## 五、我的观察与判断记录')
  lines.push('')
  lines.push(studentNote && studentNote.trim() ? studentNote.trim() : '（尚未填写）')
  lines.push('')
  return lines.join('\n')
}

export function createInitialExplorerState(datasetId = 'temperature') {
  const ds = findDataset(datasetId)
  return {
    version: 1,
    datasetId: ds.id,
    datasetTitle: ds.title,
    isBuiltIn: true,
    xLabel: ds.xLabel,
    yLabel: ds.yLabel,
    rows: ds.rows.map((r) => ({ ...r })),
    activeModels: [...ds.defaultActiveModels],
    modelParams: structuredClone(ds.defaultParams),
    queryX: ds.defaultQueryX,
    studentNote: '',
  }
}

export function loadExplorerState(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const fallback = createInitialExplorerState('temperature')
  if (!storage) return fallback
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.rows) || parsed.rows.length === 0) {
      return fallback
    }
    const cleanRows = parsed.rows
      .slice(0, MAX_ROWS)
      .filter((r) => r && Number.isFinite(Number(r.x)) && Number.isFinite(Number(r.y)))
      .map((r, idx) => ({
        id: String(r.id || `r${idx + 1}`),
        x: Number(r.x),
        y: Number(r.y),
        holdout: Boolean(r.holdout),
      }))
    if (cleanRows.length === 0) return fallback
    const activeModels = Array.isArray(parsed.activeModels)
      ? parsed.activeModels.filter((id) => Boolean(MODEL_FAMILY_MAP[id]))
      : fallback.activeModels
    return {
      version: 1,
      datasetId: typeof parsed.datasetId === 'string' ? parsed.datasetId : 'custom',
      datasetTitle: typeof parsed.datasetTitle === 'string' ? parsed.datasetTitle : '自定义小数据',
      isBuiltIn: Boolean(parsed.isBuiltIn),
      xLabel: typeof parsed.xLabel === 'string' && parsed.xLabel.trim() ? parsed.xLabel : 'x',
      yLabel: typeof parsed.yLabel === 'string' && parsed.yLabel.trim() ? parsed.yLabel : 'y',
      rows: cleanRows,
      activeModels,
      modelParams: {
        ...fallback.modelParams,
        ...(parsed.modelParams && typeof parsed.modelParams === 'object' ? parsed.modelParams : {}),
      },
      queryX: Number.isFinite(Number(parsed.queryX)) ? Number(parsed.queryX) : fallback.queryX,
      studentNote: typeof parsed.studentNote === 'string' ? parsed.studentNote : '',
    }
  } catch {
    return fallback
  }
}

export function saveExplorerState(state, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return false
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
