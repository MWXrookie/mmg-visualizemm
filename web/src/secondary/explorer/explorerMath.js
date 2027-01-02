import { EXPLORER_DATASETS, findDataset } from './explorerData.js'
export { EXPLORER_DATASETS, findDataset }

// 中学小数据探索与多模型对照工坊 3.0：纯前端离线计算与确定性拟合核心（无 DOM 依赖）
// 所有计算只提供客观读数（预测值、残差、R² / MAE / RMSE、调参区 vs 留作外推检验区对照与复杂度提示），绝不替学生判定模型优劣。

export const MAX_ROWS = 50
export const MAX_DATA_ABS = 1e12
export const MAX_TAIL_HOLDOUT = 4
export const STORAGE_KEY = 'mmg_secondary_explorer_v1'

export function arrayMin(values) {
  let result = Infinity
  for (const v of values) {
    if (Number.isFinite(v) && v < result) result = v
  }
  return result
}

export function arrayMax(values) {
  let result = -Infinity
  for (const v of values) {
    if (Number.isFinite(v) && v > result) result = v
  }
  return result
}

export function isAllowedDataValue(value) {
  return Number.isFinite(value) && Math.abs(value) <= MAX_DATA_ABS
}

export function parseStrictFinite(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : NaN
  }
  if (typeof raw !== 'string') return NaN
  let cleaned = raw.replace(/^\uFEFF/, '').trim()
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) || (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1).replace(/^\uFEFF/, '').trim()
  }
  cleaned = cleaned.replace(/[\u2212\uFF0D]/g, '-')
  if (!cleaned) return NaN
  const value = Number(cleaned)
  return Number.isFinite(value) ? value : NaN
}

const storageRecovery = new WeakMap()

export function markStorageRecovery(storage, key, raw) {
  if (!storage || typeof storage !== 'object' || typeof raw !== 'string') return
  if (!storageRecovery.has(storage)) storageRecovery.set(storage, new Map())
  storageRecovery.get(storage).set(key, raw)
}

// 覆盖前尽力将无法完整读取的原始记录备份到单槽 `${key}:recovery`；备份失败时不阻断后续正常保存。
export function preservePreviousStorage(storage, key, isValidStructure) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') return
  try {
    const raw = storage.getItem(key)
    if (!raw) return
    let preserve = storageRecovery.get(storage)?.get(key) === raw
    if (!preserve) {
      try {
        preserve = !isValidStructure(JSON.parse(raw))
      } catch {
        preserve = true
      }
    }
    if (!preserve) return
    const backupKey = `${key}:recovery`
    if (storage.getItem(backupKey) !== raw) {
      storage.setItem(backupKey, raw)
    }
    storageRecovery.get(storage)?.delete(key)
  } catch {
    // 尽力备份失败（如存储配额不足或受限环境）时忽略，不阻断正常保存。
  }
}

export function withLoadNotice(value, notice) {
  if (notice && value && typeof value === 'object') {
    Object.defineProperty(value, 'loadNotice', { value: notice, enumerable: false, configurable: true })
  }
  return value
}

export const MODEL_FAMILIES = [
  {
    id: 'linear',
    name: '一次线性',
    formulaText: 'y = a·x + b',
    paramCount: 2,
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
    paramCount: 4,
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
    paramCount: 3,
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
    paramCount: 2,
    strokeClass: 'sde-line-exponential',
    colorLight: '#9333ea',
    colorDark: '#c084fc',
    dash: '2 4',
    params: [
      { key: 'y0', label: '初始值 y₀' },
      { key: 'r', label: '增长率 r' },
    ],
  },
  {
    id: 'power',
    name: '幂函数',
    formulaText: 'y = a·x^b (x > 0)',
    paramCount: 2,
    strokeClass: 'sde-line-power',
    colorLight: '#0284c7',
    colorDark: '#38bdf8',
    dash: '5 3 2 3',
    params: [
      { key: 'a', label: '系数 a' },
      { key: 'b', label: '幂指数 b' },
    ],
  },
]

export const MODEL_FAMILY_MAP = Object.fromEntries(MODEL_FAMILIES.map((m) => [m.id, m]))

export function sanitizeModelParams(stored, fallback) {
  const result = {}
  for (const fam of MODEL_FAMILIES) {
    const id = fam.id
    const defaults = fallback?.[id] || {}
    const incoming =
      stored && typeof stored === 'object' && !Array.isArray(stored) && Object.prototype.hasOwnProperty.call(stored, id)
        ? stored[id]
        : null
    const next = {}
    for (const key of Object.keys(defaults)) {
      const value =
        incoming && typeof incoming === 'object' && !Array.isArray(incoming) && Object.prototype.hasOwnProperty.call(incoming, key)
          ? incoming[key]
          : undefined
      next[key] = typeof value === 'number' && Number.isFinite(value)
        ? value
        : (typeof defaults[key] === 'number' && Number.isFinite(defaults[key]) ? defaults[key] : 0)
    }
    result[id] = next
  }
  return result
}

export function cleanNumber(value, digits = 4) {
  if (!Number.isFinite(value)) return null
  const factor = 10 ** digits
  const scaled = value * factor
  const rounded = Number.isFinite(scaled) ? Math.round(scaled) / factor : value
  return Object.is(rounded, -0) ? 0 : rounded
}

export function formatNumber(value, digits = 2) {
  if (!Number.isFinite(value)) return '—'
  const factor = 10 ** digits
  const scaled = value * factor
  const rounded = Number.isFinite(scaled) ? Math.round(scaled) / factor : value
  const clean = Object.is(rounded, -0) ? 0 : rounded
  return String(clean)
}

export function formatSigned(value, digits = 2) {
  if (!Number.isFinite(value)) return '—'
  const factor = 10 ** digits
  const scaled = value * factor
  const rounded = Number.isFinite(scaled) ? Math.round(scaled) / factor : value
  const clean = Object.is(rounded, -0) ? 0 : rounded
  return clean > 0 ? '+' + clean : String(clean)
}

// 5 类数学模型求值器：对非有限输入与溢出严格兜底，返回有限数值或 null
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
      if (Math.abs(x) > 5000) return null
      result = y0 * Math.pow(base, x)
      break
    }
    case 'power': {
      const a = Number(params.a)
      const b = Number(params.b)
      if (!Number.isFinite(a) || !Number.isFinite(b)) return null
      if (x <= 0) return null
      result = a * Math.pow(x, b)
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
    case 'power':
      return `y = ${f(params.a, 3)}·x^${f(params.b, 3)}`
    default:
      return ''
  }
}

// ---------- 纯 JS 确定性最小二乘拟合（严格仅使用调参区 !holdout 点） ----------

function solveLinearSystem3x3(A, b) {
  const M = A.map((row, i) => [...row, b[i]])
  for (let col = 0; col < 3; col++) {
    let pivotRow = col
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) pivotRow = r
    }
    if (Math.abs(M[pivotRow][col]) < 1e-12) return null
    if (pivotRow !== col) {
      const tmp = M[col]
      M[col] = M[pivotRow]
      M[pivotRow] = tmp
    }
    const diag = M[col][col]
    for (let c = col; c < 4; c++) M[col][c] /= diag
    for (let r = 0; r < 3; r++) {
      if (r === col) continue
      const factor = M[r][col]
      for (let c = col; c < 4; c++) M[r][c] -= factor * M[col][c]
    }
  }
  const sol = [M[0][3], M[1][3], M[2][3]]
  return sol.every(Number.isFinite) ? sol : null
}

function fitSimpleOls(pairs) {
  const n = pairs.length
  if (n < 2) return null
  let sx = 0
  let sy = 0
  for (const [x, y] of pairs) {
    sx += x
    sy += y
  }
  const mx = sx / n
  const my = sy / n
  let sxx = 0
  let sxy = 0
  for (const [x, y] of pairs) {
    const dx = x - mx
    sxx += dx * dx
    sxy += dx * (y - my)
  }
  if (sxx < 1e-12) return null
  const slope = sxy / sxx
  const intercept = my - slope * mx
  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null
  return { slope, intercept }
}

// 严格仅基于调参区（!row.holdout）数据点执行确定性拟合，返回 { ok, params, trainingCount, reason? }
export function fitModelToTrainingRows(familyId, rows) {
  const result = fitModelCore(familyId, rows)
  if (familyId !== 'exponential' && familyId !== 'power') return result
  const train = (Array.isArray(rows) ? rows : []).filter((r) => r && !r.holdout && Number.isFinite(r.x) && Number.isFinite(r.y))
  const usedCount = train.filter((r) => r.y > 0 && (familyId !== 'power' || r.x > 0)).length
  return { ...result, usedCount, excludedCount: train.length - usedCount }
}

function fitModelCore(familyId, rows) {
  const train = (Array.isArray(rows) ? rows : [])
    .filter((r) => r && !r.holdout && Number.isFinite(r.x) && Number.isFinite(r.y))
    .sort((a, b) => a.x - b.x)

  if (!hasOwnModel(familyId)) {
    return { ok: false, params: null, trainingCount: train.length, reason: '未知模型类型。' }
  }

  switch (familyId) {
    case 'linear': {
      const ols = fitSimpleOls(train.map((r) => [r.x, r.y]))
      if (!ols) {
        return { ok: false, params: null, trainingCount: train.length, reason: '一次线性拟合至少需要 2 个不同 x 值的调参区观测点。' }
      }
      return {
        ok: true,
        trainingCount: train.length,
        params: { a: cleanNumber(ols.slope, 5), b: cleanNumber(ols.intercept, 4) },
      }
    }

    case 'quadratic': {
      const distinctX = new Set(train.map((r) => r.x)).size
      if (distinctX < 3) {
        return { ok: false, params: null, trainingCount: train.length, reason: '二次函数拟合至少需要 3 个不同 x 值的调参区观测点。' }
      }
      const n = train.length
      const xBar = train.reduce((acc, r) => acc + r.x, 0) / n
      let s0 = n
      let s1 = 0
      let s2 = 0
      let s3 = 0
      let s4 = 0
      let t0 = 0
      let t1 = 0
      let t2 = 0
      for (const r of train) {
        const u = r.x - xBar
        const u2 = u * u
        s1 += u
        s2 += u2
        s3 += u2 * u
        s4 += u2 * u2
        t0 += r.y
        t1 += u * r.y
        t2 += u2 * r.y
      }
      const sol = solveLinearSystem3x3(
        [
          [s0, s1, s2],
          [s1, s2, s3],
          [s2, s3, s4],
        ],
        [t0, t1, t2]
      )
      if (!sol) {
        return { ok: false, params: null, trainingCount: train.length, reason: '调参区横坐标分布退化，无法唯一求解二次函数。' }
      }
      const [c0, c1, c2] = sol
      if (Math.abs(c2) < 1e-11) {
        return {
          ok: true,
          trainingCount: train.length,
          params: { a: 0, h: cleanNumber(xBar, 3), c: cleanNumber(c0, 4) },
        }
      }
      const hShift = -c1 / (2 * c2)
      const h = xBar + hShift
      const c = c0 - (c1 * c1) / (4 * c2)
      return {
        ok: true,
        trainingCount: train.length,
        params: {
          a: cleanNumber(c2, 6),
          h: cleanNumber(h, 4),
          c: cleanNumber(c, 4),
        },
      }
    }

    case 'exponential': {
      const pos = train.filter((r) => r.y > 0)
      if (pos.length < 2) {
        return { ok: false, params: null, trainingCount: train.length, reason: '指数拟合（对数线性化）要求调参区至少有 2 个 y > 0 的观测点。' }
      }
      const ols = fitSimpleOls(pos.map((r) => [r.x, Math.log(r.y)]))
      if (!ols) {
        return { ok: false, params: null, trainingCount: train.length, reason: '调参区有效横坐标相同，无法完成指数拟合。' }
      }
      const y0 = Math.exp(ols.intercept)
      const r = Math.exp(ols.slope) - 1
      if (!Number.isFinite(y0) || !Number.isFinite(r) || 1 + r <= 0 || Math.abs(y0) > 1e9) {
        return { ok: false, params: null, trainingCount: train.length, reason: '对数拟合结果超出数值安全范围。' }
      }
      return {
        ok: true,
        trainingCount: pos.length,
        params: { y0: cleanNumber(y0, 4), r: cleanNumber(r, 5) },
      }
    }

    case 'power': {
      const pos = train.filter((r) => r.x > 0 && r.y > 0)
      if (pos.length < 2) {
        return { ok: false, params: null, trainingCount: train.length, reason: '幂函数拟合（双对数线性化）要求调参区至少有 2 个 x > 0 且 y > 0 的观测点。' }
      }
      const ols = fitSimpleOls(pos.map((r) => [Math.log(r.x), Math.log(r.y)]))
      if (!ols) {
        return { ok: false, params: null, trainingCount: train.length, reason: '调参区正横坐标相同，无法完成幂函数拟合。' }
      }
      const a = Math.exp(ols.intercept)
      const b = ols.slope
      if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 1e9 || Math.abs(b) > 20) {
        return { ok: false, params: null, trainingCount: train.length, reason: '幂函数拟合结果超出数值安全范围。' }
      }
      return {
        ok: true,
        trainingCount: pos.length,
        params: { a: cleanNumber(a, 4), b: cleanNumber(b, 4) },
      }
    }

    case 'piecewise': {
      const distinctXs = [...new Set(train.map((r) => r.x))].sort((a, b) => a - b)
      if (distinctXs.length < 4) {
        return { ok: false, params: null, trainingCount: train.length, reason: '分段折线拟合至少需要 4 个不同 x 值的调参区观测点。' }
      }
      // 候选转折点：取内部数据点及相邻中点
      const candidates = []
      for (let i = 1; i < distinctXs.length - 1; i++) {
        candidates.push(distinctXs[i])
        if (i + 1 < distinctXs.length - 1) {
          candidates.push((distinctXs[i] + distinctXs[i + 1]) / 2)
        }
      }
      let best = null
      for (const x0 of candidates) {
        const A = [
          [0, 0, 0],
          [0, 0, 0],
          [0, 0, 0],
        ]
        const rhs = [0, 0, 0]
        for (const r of train) {
          const left = Math.min(r.x - x0, 0)
          const right = Math.max(r.x - x0, 0)
          const phi = [1, left, right]
          for (let i = 0; i < 3; i++) {
            rhs[i] += phi[i] * r.y
            for (let j = 0; j < 3; j++) {
              A[i][j] += phi[i] * phi[j]
            }
          }
        }
        const sol = solveLinearSystem3x3(A, rhs)
        if (!sol) continue
        const [y0, k1, k2] = sol
        let sse = 0
        for (const r of train) {
          const pred = r.x <= x0 ? y0 + k1 * (r.x - x0) : y0 + k2 * (r.x - x0)
          const diff = pred - r.y
          sse += diff * diff
        }
        if (!best || sse < best.sse) {
          best = { sse, x0, y0, k1, k2 }
        }
      }
      if (!best) {
        return { ok: false, params: null, trainingCount: train.length, reason: '未能找到稳定的分段转折点。' }
      }
      return {
        ok: true,
        trainingCount: train.length,
        params: {
          x0: cleanNumber(best.x0, 3),
          y0: cleanNumber(best.y0, 4),
          k1: cleanNumber(best.k1, 5),
          k2: cleanNumber(best.k2, 5),
        },
      }
    }

    default:
      return { ok: false, params: null, trainingCount: train.length, reason: '不支持的模型类型。' }
  }
}

export function fitModelsToTrainingRows(modelIds, rows, currentParams = {}) {
  const nextParams = structuredClone(currentParams)
  const fitNotes = {}
  const uniqueIds = [...new Set((modelIds || []).filter((id) => hasOwnModel(id)))]
  for (const id of uniqueIds) {
    const res = fitModelToTrainingRows(id, rows)
    fitNotes[id] = res
    if (res.ok && res.params) {
      nextParams[id] = res.params
    }
  }
  return { nextParams, fitNotes }
}

// ---------- 调参区 / 留作外推检验区 末端分割工具 ----------

export function getMaxTailHoldout(rows, modelIds = []) {
  const n = Array.isArray(rows) ? rows.length : 0
  const ids = Array.isArray(modelIds) ? modelIds : [modelIds]
  const minTrain = ids.reduce((min, id) => {
    if (id === 'piecewise') return Math.max(min, 4)
    if (id === 'quadratic') return Math.max(min, 3)
    return min
  }, 2)
  return Math.max(0, Math.min(MAX_TAIL_HOLDOUT, n - minTrain))
}

export function applyTailHoldoutSplit(rows, holdoutCount, modelIds = []) {
  const safeRows = Array.isArray(rows) ? rows : []
  const maxK = getMaxTailHoldout(safeRows, modelIds)
  const k = Math.max(0, Math.min(maxK, Math.round(Number(holdoutCount) || 0)))
  // 按 x 升序确定末端 k 个点（保持原数组顺序，仅更新 holdout 标记）
  const indexed = safeRows.map((row, idx) => ({ idx, x: Number(row.x) }))
  indexed.sort((a, b) => a.x - b.x || a.idx - b.idx)
  const holdoutIndices = new Set(k > 0 ? indexed.slice(indexed.length - k).map((item) => item.idx) : [])
  return safeRows.map((row, idx) => ({
    ...row,
    holdout: holdoutIndices.has(idx),
  }))
}

export function computeHoldoutSplitInfo(rows, modelIds = []) {
  const safeRows = (Array.isArray(rows) ? rows : []).filter((r) => r && Number.isFinite(r.x) && Number.isFinite(r.y))
  const train = safeRows.filter((r) => !r.holdout)
  const hold = safeRows.filter((r) => r.holdout)
  const maxTail = getMaxTailHoldout(safeRows, modelIds)

  if (hold.length === 0 || train.length === 0) {
    return {
      isTailSplit: false,
      tailHoldoutCount: 0,
      holdoutCount: hold.length,
      trainingCount: train.length,
      maxTailHoldout: maxTail,
      splitX: null,
      trainMaxX: train.length ? arrayMax(train.map((r) => r.x)) : null,
      holdoutMinX: hold.length ? arrayMin(hold.map((r) => r.x)) : null,
    }
  }

  const trainMaxX = arrayMax(train.map((r) => r.x))
  const holdoutMinX = arrayMin(hold.map((r) => r.x))
  // 当全部留作检验点都严格位于调参区右侧时，视为干净的「调参区 / 留作外推检验区」分割
  const isTailSplit = holdoutMinX > trainMaxX
  const splitX = isTailSplit ? (trainMaxX + holdoutMinX) / 2 : null

  return {
    isTailSplit,
    tailHoldoutCount: isTailSplit ? Math.min(hold.length, maxTail) : 0,
    holdoutCount: hold.length,
    trainingCount: train.length,
    maxTailHoldout: maxTail,
    splitX,
    trainMaxX,
    holdoutMinX,
  }
}

// ---------- CSV / TSV 解析 ----------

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
  const rawText = String(text ?? '').replace(/^\uFEFF/, '')
  const rawLines = rawText.split(/\r\n|\r|\n/)
  const nonEmpty = []
  rawLines.forEach((line, index) => {
    const trimmed = line.trim()
    if (trimmed) nonEmpty.push({ lineNumber: index + 1, text: trimmed })
  })

  if (nonEmpty.length === 0) {
    return { ok: false, rows: [], xLabel: null, yLabel: null, errors: ['未检测到有效数据，请输入至少 2 行两列数值（例如：x, y）。'], warnings: [], capped: false, skippedOutOfRangeCount: 0 }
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
  let omittedErrors = 0
  const MAX_PARSE_ERRORS = 20
  let outOfRangeCount = 0
  let firstOutOfRangeLine = 0
  const clipCell = (s) => {
    const str = String(s ?? '')
    return str.length > 40 ? str.slice(0, 40) + '…' : str
  }
  const pushError = (msg) => {
    if (errors.length < MAX_PARSE_ERRORS) errors.push(msg)
    else omittedErrors++
  }

  for (let i = startIndex; i < nonEmpty.length; i++) {
    const { lineNumber, text: lineText } = nonEmpty[i]
    const parts = splitDelimitedLine(lineText)
    if (parts.length < 2) {
      pushError(`第 ${lineNumber} 行列数不足（需要至少 2 列：x 与 y）。`)
      continue
    }
    const x = parseStrictFinite(parts[0])
    const y = parseStrictFinite(parts[1])
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      pushError(`第 ${lineNumber} 行包含非有效数值（"${clipCell(parts[0])}", "${clipCell(parts[1])}"）。`)
      continue
    }
    if (Math.abs(x) > MAX_DATA_ABS || Math.abs(y) > MAX_DATA_ABS) {
      outOfRangeCount++
      if (!firstOutOfRangeLine) firstOutOfRangeLine = lineNumber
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

  if (omittedErrors > 0) {
    errors.push(`另有 ${omittedErrors} 行格式错误未展开，请先修正前面几行后重试。`)
  }
  if (capped) {
    warnings.push(`单次最多支持 ${maxRows} 行数据，已保留前 ${maxRows} 行有效记录。`)
  }

  const rangeNotice = outOfRangeCount > 0
    ? `已跳过 ${outOfRangeCount} 行数值过大的记录（首个为第 ${firstOutOfRangeLine} 行）：x 和 y 的绝对值不能超过 10¹²（1e12）。`
    : ''

  if (rows.length === 0) {
    if (rangeNotice) errors.unshift(rangeNotice)
    if (errors.length === 0) errors.push('未解析到有效的数值行，请检查输入格式。')
    return { ok: false, rows: [], xLabel, yLabel, errors, warnings, capped, skippedOutOfRangeCount: outOfRangeCount }
  }

  if (rangeNotice) warnings.push(rangeNotice)

  return {
    ok: errors.length === 0,
    rows,
    xLabel,
    yLabel,
    errors,
    warnings,
    capped,
    skippedOutOfRangeCount: outOfRangeCount,
  }
}

function sanitizeCsvCell(value) {
  const original = String(value ?? '')
  const str = original.replace(/[\r\n]+/g, ' ')
  const trimmed = str.trim()
  const normalNegative = trimmed.startsWith('-') && /^-(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed)
  const controlPrefix = /^[\t\r\n]/.test(original)
  const formulaPrefix = /^[=+\-@＝＋－＠]/.test(trimmed)
  const guarded = controlPrefix || (formulaPrefix && !normalNegative) ? "'" + str : str
  if (/[",]/.test(guarded)) return '"' + guarded.replace(/"/g, '""') + '"'
  return guarded
}

export function rowsToCsv(rows, xLabel = 'x', yLabel = 'y') {
  const header = `${sanitizeCsvCell(xLabel)},${sanitizeCsvCell(yLabel)},留作检验`
  const body = (rows || []).map((r) => `${r.x},${r.y},${r.holdout ? 1 : 0}`)
  return [header, ...body].join('\n')
}

// ---------- 客观评价指标（R²、MAE、RMSE、参数个数 k） ----------

function computeSubsetStats(items, modelId) {
  const valid = []
  for (const item of items) {
    const res = item.residuals[modelId]
    if (res !== null && Number.isFinite(res) && Number.isFinite(item.y)) {
      valid.push({ y: item.y, res })
    }
  }
  const count = valid.length
  if (count === 0) {
    return { count: 0, mae: null, rmse: null, r2: null }
  }
  let mae = 0
  let maxAbs = 0
  let yMean = 0
  for (let i = 0; i < count; i++) {
    const v = valid[i]
    const a = Math.abs(v.res)
    if (a > maxAbs) maxAbs = a
    mae += a / count
    yMean += (v.y - yMean) / (i + 1)
  }
  let rmse = 0
  if (maxAbs > 0) {
    let scaledSq = 0
    for (const v of valid) {
      const r = v.res / maxAbs
      scaledSq += r * r
    }
    rmse = maxAbs * Math.sqrt(scaledSq / count)
  }
  let r2 = null
  if (count >= 2) {
    let maxDy = 0
    for (const v of valid) {
      const ady = Math.abs(v.y - yMean)
      if (ady > maxDy) maxDy = ady
    }
    if (maxDy > 1e-9) {
      let dyScaledSq = 0
      for (const v of valid) {
        const dy = (v.y - yMean) / maxDy
        dyScaledSq += dy * dy
      }
      const rmseY = maxDy * Math.sqrt(dyScaledSq / count)
      if (rmseY > 0 && Number.isFinite(rmseY) && Number.isFinite(rmse)) {
        const ratio = rmse / rmseY
        const candidate = 1 - ratio * ratio
        r2 = Number.isFinite(candidate) ? candidate : null
      }
    }
  }
  return { count, mae, rmse, r2 }
}

// 计算每个数据点在各启用模型下的预测值、「预测减观测」，以及调参区 / 留作检验区的 MAE、RMSE、R²
export function computeModelEvaluation(rows, activeModels, modelParams) {
  const safeRows = Array.isArray(rows) ? rows : []
  const models = Array.isArray(activeModels) ? activeModels.filter((id) => hasOwnModel(id)) : []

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

  const calItems = pointResults.filter((item) => !item.holdout)
  const holdItems = pointResults.filter((item) => item.holdout)

  const summary = {}
  for (const modelId of models) {
    const cal = computeSubsetStats(calItems, modelId)
    const hold = computeSubsetStats(holdItems, modelId)
    summary[modelId] = {
      calibrationCount: cal.count,
      calibrationMad: cal.mae,
      calibrationRmse: cal.rmse,
      calibrationR2: cal.r2,
      holdoutCount: hold.count,
      holdoutMad: hold.mae,
      holdoutRmse: hold.rmse,
      holdoutR2: hold.r2,
      paramCount: MODEL_FAMILY_MAP[modelId]?.paramCount ?? 2,
    }
  }

  return {
    points: pointResults,
    summary,
    calibrationTotal: calItems.length,
    holdoutTotal: holdItems.length,
  }
}

// 克制、非指令性的复杂度与泛化提示（不替学生做决定）
export function buildComplexityNote(primaryId, compareId, evaluation, queryInfo) {
  const famA = hasOwnModel(primaryId) ? MODEL_FAMILY_MAP[primaryId] : null
  const sumA = hasOwnModel(primaryId) ? evaluation?.summary?.[primaryId] : null
  if (!famA || !sumA) {
    return {
      tone: 'neutral',
      title: '复杂度与泛化提示',
      text: '启用主模型与对照模型后，可并排比较两者在调参区与留作外推检验区上的 R²、MAE 与 RMSE。',
    }
  }

  const famB = compareId && compareId !== 'none' && compareId !== primaryId && hasOwnModel(compareId) ? MODEL_FAMILY_MAP[compareId] : null
  const sumB = famB ? evaluation?.summary?.[compareId] : null

  if (!famB || !sumB) {
    if (sumA.holdoutCount === 0) {
      return {
        tone: 'neutral',
        title: '复杂度与泛化提示',
        text: `当前仅启用 ${famA.name}（参数个数 k = ${sumA.paramCount}），且尚未划出留作检验点。可开启对照模型 B 或拖动「留作外推检验点数」滑块观察样本外表现。`,
      }
    }
    if (Number.isFinite(sumA.calibrationMad) && Number.isFinite(sumA.holdoutMad) && sumA.holdoutMad > Math.max(sumA.calibrationMad * 1.4, 0.2)) {
      return {
        tone: 'caution',
        title: '复杂度与泛化提示',
        text: `${famA.name}（k = ${sumA.paramCount}）在留作外推检验区的 MAE（${formatNumber(sumA.holdoutMad, 3)}）高于调参区 MAE（${formatNumber(sumA.calibrationMad, 3)}），提示样本边界之外可能出现机制变化或弯曲放大，请结合问题背景核查。`,
      }
    }
    return {
      tone: 'neutral',
      title: '复杂度与泛化提示',
      text: `${famA.name}（k = ${sumA.paramCount}）已给出调参区与留作检验区的客观误差读数，建议再叠加一个不同复杂度的对照模型 B 进行横向比较。`,
    }
  }

  // 双模型对照场景
  const kA = sumA.paramCount
  const kB = sumB.paramCount
  const moreComplex = kA > kB ? { fam: famA, sum: sumA } : kB > kA ? { fam: famB, sum: sumB } : null
  const simpler = kA > kB ? { fam: famB, sum: sumB } : kB > kA ? { fam: famA, sum: sumA } : null

  if (moreComplex && simpler && sumA.holdoutCount > 0 && sumB.holdoutCount > 0) {
    const mcCal = moreComplex.sum.calibrationMad
    const spCal = simpler.sum.calibrationMad
    const mcHold = moreComplex.sum.holdoutMad
    const spHold = simpler.sum.holdoutMad
    if (
      Number.isFinite(mcCal) &&
      Number.isFinite(spCal) &&
      Number.isFinite(mcHold) &&
      Number.isFinite(spHold) &&
      mcCal <= spCal * 1.05 &&
      mcHold > spHold * 1.25
    ) {
      return {
        tone: 'caution',
        title: '复杂度与泛化提示',
        text: `${moreComplex.fam.name}（k = ${moreComplex.sum.paramCount}）在调参区贴合更紧（MAE ${formatNumber(mcCal, 3)} vs ${formatNumber(spCal, 3)}），但在留作外推检验区偏差放大（MAE ${formatNumber(mcHold, 3)} vs ${formatNumber(spHold, 3)}）；参数更多可能带来局部弯曲过度，请结合实际变化机制权衡。`,
      }
    }
  }

  if (sumA.holdoutCount === 0) {
    return {
      tone: 'neutral',
      title: '复杂度与泛化提示',
      text: `当前仅展示调参区读数（${famA.name} k = ${kA}，${famB.name} k = ${kB}）。向右拖动「留作外推检验点数」滑块（1～4 点），可直观观察两模型在未参与调参的末端点上是否开始分叉。`,
    }
  }

  if (queryInfo?.isExtrapolation) {
    const pA = queryInfo.predictions?.[primaryId]
    const pB = queryInfo.predictions?.[compareId]
    if (Number.isFinite(pA) && Number.isFinite(pB)) {
      const gap = Math.abs(pA - pB)
      return {
        tone: 'neutral',
        title: '复杂度与泛化提示',
        text: `在观测范围外 x = ${formatNumber(queryInfo.x, 2)} 处，${famA.name}（k = ${kA}）与 ${famB.name}（k = ${kB}）的预测相差 ${formatNumber(gap, 2)}。外推距离越远，不同函数族的弯曲假设分歧通常越明显。`,
      }
    }
  }

  return {
    tone: 'neutral',
    title: '复杂度与泛化提示',
    text: `${famA.name}（k = ${kA}）与 ${famB.name}（k = ${kB}）的调参区与检验区指标已并排列出。可结合参数物理含义、残差分布形态与样本外误差自行判断适用范围。`,
  }
}

// 检验点 / 查询点分析：判断是否处于观测范围 [xMin, xMax] 之外（外推）
export function analyzeQueryPoint(rows, queryX, activeModels, modelParams) {
  const safeRows = Array.isArray(rows) ? rows.filter((r) => r && Number.isFinite(r.x)) : []
  const xs = safeRows.map((r) => r.x)
  const xMin = xs.length ? arrayMin(xs) : null
  const xMax = xs.length ? arrayMax(xs) : null
  const validQuery = Number.isFinite(queryX)
  const isExtrapolation = Boolean(validQuery && xMin !== null && xMax !== null && (queryX < xMin || queryX > xMax))
  const predictions = {}
  for (const modelId of activeModels || []) {
    if (!hasOwnModel(modelId)) continue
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
  const validRows = Array.isArray(rows) ? rows.filter(Boolean) : []
  const xs = validRows.map((r) => r.x).filter(Number.isFinite)
  const ys = validRows.map((r) => r.y).filter(Number.isFinite)
  const xMin = xs.length ? arrayMin(xs) : 0
  const xMax = xs.length ? arrayMax(xs) : 10
  const yMin = ys.length ? arrayMin(ys) : 0
  const yMax = ys.length ? arrayMax(ys) : 10
  const xSpan = Math.max(xMax - xMin, 1)
  const ySpan = Math.max(yMax - yMin, 1)
  const slopeScale = Math.max((ySpan / xSpan) * 4, 1)
  const quadScale = Math.max((ySpan / (xSpan * xSpan)) * 8, 0.001)

  const roundStep = (span) => {
    const raw = span / 200
    if (raw <= 0) return 0.01
    const mag = 10 ** Math.floor(Math.log10(raw))
    const norm = raw / mag
    const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10
    return cleanNumber(nice * mag, 6) || 0.0001
  }

  const aPowerMax = Math.max(Math.abs(yMax) * 2, 20)

  return {
    linear: {
      a: { min: cleanNumber(-slopeScale, 4), max: cleanNumber(slopeScale, 4), step: roundStep(slopeScale * 2) },
      b: { min: cleanNumber(yMin - ySpan * 2, 2), max: cleanNumber(yMax + ySpan * 2, 2), step: roundStep(ySpan * 4) },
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
    power: {
      a: { min: 0.01, max: cleanNumber(aPowerMax, 2), step: roundStep(aPowerMax) },
      b: { min: -2, max: 3, step: 0.02 },
    },
  }
}

// 为自定义数据生成一套温和的初始参数（基于数据范围的简单中点，不做自动择优）
export function initialParamsForRows(rows) {
  const defaults = {
    linear: { a: 1, b: 0 },
    piecewise: { x0: 5, y0: 5, k1: 1, k2: 1 },
    quadratic: { a: 0, h: 5, c: 5 },
    exponential: { y0: 1, r: 0.05 },
    power: { a: 1, b: 0.5 },
  }
  const validRows = (Array.isArray(rows) ? rows : []).filter(
    (r) => r && typeof r === 'object' && Number.isFinite(r.x) && Number.isFinite(r.y)
  )
  if (validRows.length === 0) return defaults
  const xs = validRows.map((r) => r.x)
  const ys = validRows.map((r) => r.y)
  const xMin = arrayMin(xs)
  const xMax = arrayMax(xs)
  const yMin = arrayMin(ys)
  const yMax = arrayMax(ys)
  const xMid = cleanNumber(xMin / 2 + xMax / 2, 2) ?? 0
  const yMid = cleanNumber(yMin / 2 + yMax / 2, 2) ?? 0
  const sorted = validRows.sort((a, b) => a.x - b.x)
  const firstPt = sorted[0]
  const lastPt = sorted[sorted.length - 1]
  const dx = lastPt.x - firstPt.x
  const dy = lastPt.y - firstPt.y
  const rawSlope = Number.isFinite(dx) && Number.isFinite(dy) && Math.abs(dx) > 1e-9 ? dy / dx : 0
  const avgSlope = cleanNumber(Number.isFinite(rawSlope) ? rawSlope : 0, 4) ?? 0
  const rawIntercept = firstPt.y - avgSlope * firstPt.x
  const intercept = cleanNumber(Number.isFinite(rawIntercept) ? rawIntercept : 0, 2) ?? 0
  const baseY0 = cleanNumber(Math.max(firstPt.y, 1), 2) ?? 1

  return {
    linear: { a: avgSlope, b: intercept },
    piecewise: { x0: xMid, y0: yMid, k1: avgSlope, k2: avgSlope },
    quadratic: { a: 0, h: xMid, c: yMid },
    exponential: { y0: baseY0, r: 0.03 },
    power: { a: cleanNumber(Math.max(yMin, 1), 2) ?? 1, b: 0.5 },
  }
}

// 导出干净、结构化的 Markdown 笔记（用于放入学生的建模记录或报告）
export function buildExplorerMarkdown(state) {
  const {
    datasetTitle = '自定义小数据',
    isBuiltIn = false,
    xLabel = 'x',
    yLabel = 'y',
    rows = [],
    activeModels = [],
    primaryModel = activeModels[0] || 'linear',
    compareModel = activeModels[1] || 'none',
    modelParams = {},
    queryX = null,
    studentNote = '',
  } = state || {}

  const evalResult = computeModelEvaluation(rows, activeModels, modelParams)
  const queryInfo = analyzeQueryPoint(rows, queryX, activeModels, modelParams)
  const complexityNote = buildComplexityNote(primaryModel, compareModel, evalResult, queryInfo)
  const lines = []

  lines.push(`# 小数据探索与多模型对照记录：${datasetTitle}${isBuiltIn ? '（教学数据集）' : ''}`)
  lines.push('')
  lines.push(`- 横轴变量：${xLabel}`)
  lines.push(`- 纵轴变量：${yLabel}`)
  lines.push(`- 数据点总数：${rows.length}（建模点 ${evalResult.calibrationTotal} 个，留作检验点 ${evalResult.holdoutTotal} 个）`)
  lines.push('')

  lines.push('## 一、启用的模型与参数')
  if (activeModels.length === 0) {
    lines.push('- （当前未启用任何模型）')
  } else {
    for (const id of activeModels) {
      const fam = hasOwnModel(id) ? MODEL_FAMILY_MAP[id] : null
      if (!fam) continue
      const roleTag = id === primaryModel ? ' [主模型 A]' : id === compareModel ? ' [对照模型 B]' : ''
      lines.push(`- **${fam.name}${roleTag}**（k = ${fam.paramCount}）：\`${formatModelEquation(id, modelParams[id])}\``)
    }
  }
  lines.push('')

  lines.push('## 二、客观指标对照（调参区 vs 留作外推检验区）')
  if (activeModels.length === 0) {
    lines.push('（无启用模型）')
  } else {
    lines.push('| 模型 | 参数数 k | 调参区 R² | 调参区 MAE | 调参区 RMSE | 检验区 MAE | 检验区 RMSE |')
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |')
    for (const id of activeModels) {
      const fam = hasOwnModel(id) ? MODEL_FAMILY_MAP[id] : null
      const s = evalResult.summary[id]
      if (!fam || !s) continue
      lines.push(
        `| ${fam.name} | ${s.paramCount} | ${formatNumber(s.calibrationR2, 3)} | ${formatNumber(s.calibrationMad, 3)} | ${formatNumber(s.calibrationRmse, 3)} | ${formatNumber(s.holdoutMad, 3)} | ${formatNumber(s.holdoutRmse, 3)} |`
      )
    }
  }
  lines.push('')
  lines.push(`> **${complexityNote.title}**：${complexityNote.text}`)
  lines.push('')

  if (queryInfo.x !== null) {
    const scopeText = queryInfo.isExtrapolation
      ? `超出观测范围 [${formatNumber(queryInfo.xMin, 2)}, ${formatNumber(queryInfo.xMax, 2)}]，属于外推，请谨慎判断`
      : `位于观测范围 [${formatNumber(queryInfo.xMin, 2)}, ${formatNumber(queryInfo.xMax, 2)}] 内（内插）`
    lines.push(`## 三、查询点预测（${xLabel} = ${formatNumber(queryInfo.x, 3)}）`)
    lines.push(`- 区间位置：${scopeText}`)
    for (const id of activeModels) {
      const fam = hasOwnModel(id) ? MODEL_FAMILY_MAP[id] : null
      if (!fam) continue
      lines.push(`- ${fam.name}预测值：${formatNumber(queryInfo.predictions[id], 3)}`)
    }
    lines.push('')
  }

  lines.push('## 四、逐点观测值与「预测减观测」读数')
  const headerCols = [xLabel, yLabel, '用途']
  for (const id of activeModels) {
    const fam = hasOwnModel(id) ? MODEL_FAMILY_MAP[id] : null
    if (!fam) continue
    headerCols.push(`${fam.name}预测`, `${fam.name}(预测减观测)`)
  }
  lines.push('| ' + headerCols.join(' | ') + ' |')
  lines.push('| ' + headerCols.map(() => '---').join(' | ') + ' |')
  for (const pt of evalResult.points) {
    const cols = [formatNumber(pt.x, 3), formatNumber(pt.y, 3), pt.holdout ? '留作检验' : '建模点']
    for (const id of activeModels) {
      cols.push(formatNumber(pt.predictions[id], 3), formatSigned(pt.residuals[id], 3))
    }
    lines.push('| ' + cols.join(' | ') + ' |')
  }
  lines.push('')

  lines.push('## 五、我的观察与判断')
  lines.push(studentNote.trim() ? studentNote.trim() : '（待补充：结合实际机制、检验点误差与外推合理性写下你的判断）')
  lines.push('')

  return lines.join('\n')
}

export function createInitialExplorerState(datasetId = 'temperature') {
  const ds = findDataset(datasetId)
  const primaryModel = ds.defaultActiveModels[0] || 'linear'
  const compareModel = ds.defaultActiveModels[1] || 'none'
  return {
    version: 2,
    datasetId: ds.id,
    datasetTitle: ds.title,
    isBuiltIn: true,
    xLabel: ds.xLabel,
    yLabel: ds.yLabel,
    rows: ds.rows.map((r) => ({ ...r })),
    activeModels: [...ds.defaultActiveModels],
    primaryModel,
    compareModel,
    modelParams: structuredClone(ds.defaultParams),
    queryX: ds.defaultQueryX,
    studentNote: '',
  }
}

const hasOwnModel = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(MODEL_FAMILY_MAP, id)

export function loadExplorerState(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const fallback = createInitialExplorerState('temperature')
  if (!storage) return fallback
  let raw = null
  try {
    raw = storage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.rows) || parsed.rows.length === 0) {
      markStorageRecovery(storage, STORAGE_KEY, raw)
      return withLoadNotice(fallback, '无法读取已保存的探索数据，原始记录已尽力备份。')
    }
    const cleanRows = []
    let outOfRange = 0
    let discarded = 0
    for (let idx = 0; idx < parsed.rows.length; idx++) {
      const r = parsed.rows[idx]
      const x = r && typeof r === 'object' ? parseStrictFinite(r.x) : NaN
      const y = r && typeof r === 'object' ? parseStrictFinite(r.y) : NaN
      if (!r || !Number.isFinite(x) || !Number.isFinite(y)) {
        discarded++
        continue
      }
      if (!isAllowedDataValue(x) || !isAllowedDataValue(y)) {
        outOfRange++
        discarded++
        continue
      }
      if (cleanRows.length >= MAX_ROWS) {
        discarded += parsed.rows.length - idx
        break
      }
      const idVal =
        typeof r.id === 'string' && r.id
          ? r.id
          : typeof r.id === 'number' && Number.isFinite(r.id)
            ? String(r.id)
            : `r${idx + 1}`
      cleanRows.push({
        id: idVal.slice(0, 32),
        x,
        y,
        holdout: Boolean(r.holdout),
      })
    }
    const notices = []
    if (outOfRange) notices.push(`已跳过 ${outOfRange} 行绝对值超过 10¹²（1e12）的已保存数据。`)
    if (discarded > outOfRange) notices.push(`另有 ${discarded - outOfRange} 行无效或超出 ${MAX_ROWS} 行上限的已保存数据未载入。`)
    const loadNotice = notices.join('')
    if (discarded) markStorageRecovery(storage, STORAGE_KEY, raw)
    if (cleanRows.length === 0) return withLoadNotice(fallback, loadNotice || '无法读取已保存的探索数据，原始记录已尽力备份。')
    const filteredModels = Array.isArray(parsed.activeModels)
      ? [...new Set(parsed.activeModels.filter((id) => hasOwnModel(id)))]
      : fallback.activeModels
    const activeModels = filteredModels.length > 0 ? filteredModels : ['linear']
    if (Array.isArray(parsed.activeModels) && filteredModels.length === 0) {
      markStorageRecovery(storage, STORAGE_KEY, raw)
    }
    const defaultParams = initialParamsForRows(cleanRows)
    const mergedParams = sanitizeModelParams(parsed.modelParams, defaultParams)
    const primaryModel = hasOwnModel(parsed.primaryModel)
      ? parsed.primaryModel
      : activeModels[0] || 'linear'
    const compareModel =
      parsed.compareModel === 'none'
        ? 'none'
        : hasOwnModel(parsed.compareModel) && parsed.compareModel !== primaryModel
          ? parsed.compareModel
          : activeModels.find((id) => id !== primaryModel) || 'none'
    const parsedQueryX = parseStrictFinite(parsed.queryX)
    const queryX = isAllowedDataValue(parsedQueryX) ? parsedQueryX : null

    return withLoadNotice({
      version: 2,
      datasetId: typeof parsed.datasetId === 'string' ? parsed.datasetId.slice(0, 64) : 'custom',
      datasetTitle: typeof parsed.datasetTitle === 'string' && parsed.datasetTitle.trim() ? parsed.datasetTitle.trim().slice(0, 120) : '自定义小数据',
      isBuiltIn: Boolean(parsed.isBuiltIn),
      xLabel: typeof parsed.xLabel === 'string' && parsed.xLabel.trim() ? parsed.xLabel.trim().slice(0, 80) : 'x',
      yLabel: typeof parsed.yLabel === 'string' && parsed.yLabel.trim() ? parsed.yLabel.trim().slice(0, 80) : 'y',
      rows: cleanRows,
      activeModels,
      primaryModel,
      compareModel,
      modelParams: mergedParams,
      queryX,
      studentNote: typeof parsed.studentNote === 'string' ? parsed.studentNote.slice(0, 2000) : '',
    }, loadNotice)
  } catch {
    if (raw) markStorageRecovery(storage, STORAGE_KEY, raw)
    return withLoadNotice(fallback, raw ? '无法读取已保存的探索数据，原始记录已尽力备份。' : '')
  }
}

export function saveExplorerState(state, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !state) return false
  try {
    preservePreviousStorage(
      storage,
      STORAGE_KEY,
      (v) => Boolean(v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.rows) && v.rows.length > 0)
    )
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

// 残差茎叶图数据：逐点有符号残差（预测减观测）与对称纵轴尺度
export function computeResidualSeries(rows, activeModels, modelParams) {
  const evaluation = computeModelEvaluation(rows, activeModels, modelParams)
  let maxAbsResidual = 0
  let hasAny = false
  for (const pt of evaluation.points) {
    for (const modelId of activeModels || []) {
      const res = pt.residuals?.[modelId]
      if (Number.isFinite(res)) {
        hasAny = true
        const abs = Math.abs(res)
        if (abs > maxAbsResidual) maxAbsResidual = abs
      }
    }
  }
  return {
    points: evaluation.points,
    summary: evaluation.summary,
    maxAbsResidual,
    hasAny,
  }
}

export const SWEEP_RATIOS = [-0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2]

// 确定性 ±20% 单参数敏感性扫描（9 个等距点）：
// 仅客观展示拟合点与留作检验点平均绝对偏差的变化曲线，绝不自动推荐或判定模型优劣。
export function computeParameterSensitivitySweep(rows, modelId, paramKey, modelParams) {
  const fam = hasOwnModel(modelId) ? MODEL_FAMILY_MAP[modelId] : null
  if (!fam || !fam.params.some((p) => p.key === paramKey)) {
    return { modelId, paramKey, baseValue: null, usedFallbackSpan: false, points: [] }
  }
  const currentParams = modelParams?.[modelId] || {}
  const baseValue = Number(currentParams[paramKey])
  if (!Number.isFinite(baseValue)) {
    return { modelId, paramKey, baseValue: null, usedFallbackSpan: false, points: [] }
  }

  const usedFallbackSpan = Math.abs(baseValue) < 1e-12
  let fallbackHalfSpan = 1
  if (usedFallbackSpan) {
    const ranges = deriveParameterRanges(rows)
    const r = ranges?.[modelId]?.[paramKey]
    if (r && Number.isFinite(r.max) && Number.isFinite(r.min) && r.max > r.min) {
      fallbackHalfSpan = Math.max((r.max - r.min) * 0.25, r.step * 4 || 0.1)
    }
  }

  const points = SWEEP_RATIOS.map((ratio, index) => {
    const rawVal = usedFallbackSpan
      ? baseValue + (ratio / 0.2) * fallbackHalfSpan
      : baseValue * (1 + ratio)
    const value = cleanNumber(rawVal, 6)
    const perturbed = {
      ...currentParams,
      [paramKey]: value,
    }
    const evalRes = computeModelEvaluation(rows, [modelId], { [modelId]: perturbed })
    const summary = evalRes.summary[modelId] || {
      calibrationCount: 0,
      calibrationMad: null,
      holdoutCount: 0,
      holdoutMad: null,
    }
    const pct = Math.round(ratio * 100)
    return {
      index,
      ratio,
      pct,
      pctLabel: pct === 0 ? '0%' : (pct > 0 ? '+' + pct + '%' : pct + '%'),
      value,
      isCurrent: ratio === 0,
      calibrationMad: summary.calibrationMad,
      holdoutMad: summary.holdoutMad,
      calibrationCount: summary.calibrationCount,
      holdoutCount: summary.holdoutCount,
    }
  })

  return {
    modelId,
    paramKey,
    baseValue,
    usedFallbackSpan,
    points,
  }
}
