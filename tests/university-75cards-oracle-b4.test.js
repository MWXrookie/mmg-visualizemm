import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

import { RICH_CARD_BY_ID } from '../web/src/university/cards-rich/index.js'
import {
  REG_PRESETS,
  REG_TRUE_BETA,
  computeRegularizationPoint,
} from '../web/src/university/extraLabsMath.js'
import {
  KMEANS_DATASETS,
  runKMeansTrace,
} from '../web/src/university/batch2LabsMath.js'
import {
  preparePcaData,
  computePca2D,
  evaluateProjectionAngle,
} from '../web/src/university/batch3LabsMath.js'
import {
  computeDepthComplexityCurve,
  computeImpurity,
  trainDecisionTree2D,
  predictTreePoint,
} from '../web/src/university/batch4LabsMath.js'
import { regression as modelsRegression } from '../web/src/university/models.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const CAUSAL_PROLOGUE_PATH = resolve(__dirname, '../web/src/university/CausalPrologue.jsx')

const BATCH4_IDS = [
  'linear-regression',
  'residual',
  'ridge',
  'logistic',
  'validation',
  'classification',
  'decision-tree',
  'kmeans',
  'pca',
  'decomposition',
  'smoothing',
  'arima',
]

function approxEqual(actual, expected, tol = 1e-9, label = '') {
  assert.ok(
    Number.isFinite(actual) && Number.isFinite(expected) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`,
  )
}

function normalizeFormulaText(str) {
  return String(str)
    .replace(/\\(?:mathrm|operatorname|text)\{([^}]*)\}/g, '$1')
    .replace(/\\cdot/g, '')
    .replace(/\\,|\\;|\\!/g, '')
    .replace(/[·_\s{}]/g, '')
    .replace(/−/g, '-')
}

function cardFullCaseText(card) {
  const symText = Array.isArray(card.formula?.symbols)
    ? card.formula.symbols.map((s) => `${s.sym || ''} ${s.meaning || ''} ${s.scale || ''}`).join(' ')
    : ''
  return [
    card.formula?.expr || '',
    symText,
    card.formula?.conditions || '',
    card.coreCase?.title || '',
    card.coreCase?.setup || '',
    card.coreCase?.takeaway || '',
    card.transferPractice?.prompt || '',
    card.transferPractice?.reasoning || '',
  ].join(' ')
}

/* =========================================================================
 * 独立纯 JS 参考算法（Zero dependency on app math modules）
 * ========================================================================= */

function oracleOlsSimple(xs, ys) {
  const n = xs.length
  const meanX = xs.reduce((s, v) => s + v, 0) / n
  const meanY = ys.reduce((s, v) => s + v, 0) / n
  let sxx = 0
  let sxy = 0
  let sst = 0
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX
    const dy = ys[i] - meanY
    sxx += dx * dx
    sxy += dx * dy
    sst += dy * dy
  }
  const slope = sxy / sxx
  const intercept = meanY - slope * meanX
  const residuals = ys.map((y, i) => y - (slope * xs[i] + intercept))
  const sse = residuals.reduce((s, e) => s + e * e, 0)
  const r2 = 1 - sse / sst
  return { meanX, meanY, slope, intercept, residuals, sse, sst, r2 }
}

function oracleMatMul(A, B) {
  const m = A.length
  const k = B.length
  const n = B[0].length
  const out = Array.from({ length: m }, () => new Array(n).fill(0))
  for (let i = 0; i < m; i++) {
    for (let t = 0; t < k; t++) {
      for (let j = 0; j < n; j++) out[i][j] += A[i][t] * B[t][j]
    }
  }
  return out
}

function oracleTranspose(A) {
  return A[0].map((_, j) => A.map((row) => row[j]))
}

function oracleInvertMatrix(M) {
  const n = M.length
  const aug = M.map((row, i) => [
    ...row.map(Number),
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r
    }
    if (Math.abs(aug[pivot][col]) < 1e-12) return null
    ;[aug[col], aug[pivot]] = [aug[pivot], aug[col]]
    const div = aug[col][col]
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= div
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const factor = aug[r][col]
      for (let j = 0; j < 2 * n; j++) aug[r][j] -= factor * aug[col][j]
    }
  }
  return aug.map((row) => row.slice(n))
}

function oracleCookDistance(stdResidual, leverage, p) {
  if (!(leverage >= 0 && leverage < 1)) return undefined
  return ((stdResidual * stdResidual) / (p + 1)) * (leverage / (1 - leverage))
}

function oracleSoftThreshold(z, thr) {
  if (z > thr) return z - thr
  if (z < -thr) return z + thr
  return 0
}

function oracleRidgeLasso2D(lambda, rho, noiseScale = 1.0, betaTrue = [2.2, 0.8]) {
  const noiseGrad = [0.22, -0.22]
  const [t1, t2] = betaTrue
  const b1 = t1 + rho * t2 + noiseGrad[0] * noiseScale
  const b2 = rho * t1 + t2 + noiseGrad[1] * noiseScale

  // G = [[1, rho], [rho, 1]] 的特征值为 1+rho 与 1-rho，条件数 κ = λ_max / λ_min
  const eigMax = 1 + Math.abs(rho)
  const eigMin = 1 - Math.abs(rho)
  const kappa = eigMax / eigMin

  const detG = 1 - rho * rho
  const ols = [(b1 - rho * b2) / detG, (b2 - rho * b1) / detG]

  const lamEff = lambda / 4
  const a = 1 + lamEff
  const detR = a * a - rho * rho
  const ridge = [(a * b1 - rho * b2) / detR, (a * b2 - rho * b1) / detR]

  // Lasso 坐标下降（N=4 口径，lamEff = lambda / 4）
  let l1 = ols[0]
  let l2 = ols[1]
  if (lamEff > 0) {
    for (let it = 0; it < 500; it++) {
      const n1 = oracleSoftThreshold(b1 - rho * l2, lamEff)
      const n2 = oracleSoftThreshold(b2 - rho * n1, lamEff)
      if (Math.hypot(n1 - l1, n2 - l2) < 1e-13) {
        l1 = n1
        l2 = n2
        break
      }
      l1 = n1
      l2 = n2
    }
  }
  const evalValMse = ([u1, u2]) => {
    const d1 = u1 - t1
    const d2 = u2 - t2
    const q = d1 * d1 + 2 * rho * d1 * d2 + d2 * d2
    return 0.25 + 0.35 * q + 0.35 * (d1 * d1 + d2 * d2)
  }

  return {
    b: [b1, b2],
    lamEff,
    kappa,
    ols,
    ridge,
    lasso: [l1, l2],
    valMseOls: evalValMse(ols),
    valMseRidge: evalValMse(ridge),
    valMseLasso: evalValMse([l1, l2]),
  }
}

function oracleLogit(p) {
  return Math.log(p / (1 - p))
}

function oracleSigmoid(z) {
  return 1 / (1 + Math.exp(-z))
}

function oracleConfusionMetrics({ tp, fp, fn, tn }) {
  const total = tp + fp + fn + tn
  const accuracy = total > 0 ? (tp + tn) / total : undefined
  const precision = tp + fp > 0 ? tp / (tp + fp) : undefined
  const recall = tp + fn > 0 ? tp / (tp + fn) : undefined
  const f1CountDen = 2 * tp + fp + fn
  const f1Count = f1CountDen > 0 ? (2 * tp) / f1CountDen : undefined
  const f1Harmonic =
    precision !== undefined && recall !== undefined && precision + recall > 0
      ? (2 * precision * recall) / (precision + recall)
      : undefined
  return { total, accuracy, precision, recall, f1Count, f1Harmonic }
}

function oracleEigenSym2x2(a, b, d) {
  const trace = a + d
  const disc = Math.sqrt((a - d) ** 2 + 4 * b * b)
  const lam1 = 0.5 * (trace + disc)
  const lam2 = 0.5 * (trace - disc)
  let vx, vy
  if (Math.abs(b) > 1e-14) {
    vx = lam1 - d
    vy = b
  } else if (a >= d) {
    vx = 1
    vy = 0
  } else {
    vx = 0
    vy = 1
  }
  const len = Math.hypot(vx, vy)
  vx /= len
  vy /= len
  if (vy < 0 || (Math.abs(vy) < 1e-12 && vx < 0)) {
    vx = -vx
    vy = -vy
  }
  return {
    lam1,
    lam2,
    v1: [vx, vy],
    v2: [-vy, vx],
    evr1: lam1 / trace,
    evr2: lam2 / trace,
    angleDeg: ((Math.atan2(vy, vx) * 180) / Math.PI + 180) % 180,
  }
}

function oracleClusterPurity(assignments, truthGroups) {
  const bins = new Map()
  for (let i = 0; i < assignments.length; i++) {
    const c = assignments[i]
    if (!bins.has(c)) bins.set(c, new Map())
    const counts = bins.get(c)
    counts.set(truthGroups[i], (counts.get(truthGroups[i]) || 0) + 1)
  }
  let matched = 0
  for (const counts of bins.values()) {
    matched += Math.max(...counts.values())
  }
  return { matched, total: assignments.length, purity: matched / assignments.length }
}

function oracleDiff(series, lag = 1) {
  const out = []
  for (let t = lag; t < series.length; t++) out.push(series[t] - series[t - lag])
  return out
}

function oracleHwAdditiveStep({ y, lPrev, bPrev, sLag, alpha, beta, gamma }) {
  const l = alpha * (y - sLag) + (1 - alpha) * (lPrev + bPrev)
  const b = beta * (l - lPrev) + (1 - beta) * bPrev
  const s = gamma * (y - l) + (1 - gamma) * sLag
  return { l, b, s }
}

/* =========================================================================
 * 0. 注册表完整性校验（必须经由 cards-rich/index.js 导入 RICH_CARD_BY_ID）
 * ========================================================================= */

test('B4 oracle: RICH_CARD_BY_ID exposes all 12 ml-ts cards and syncs hasLab metadata', () => {
  for (const id of BATCH4_IDS) {
    assert.ok(RICH_CARD_BY_ID[id], `RICH_CARD_BY_ID missing ${id}`)
    assert.equal(RICH_CARD_BY_ID[id].id, id)
  }
  // index.js 统一同步了 13 个深度建模实验室及 linear-regression 的 hasLab 状态
  const labIds = new Set(['linear-regression', 'ridge', 'decision-tree', 'kmeans', 'pca'])
  for (const id of BATCH4_IDS) {
    assert.equal(RICH_CARD_BY_ID[id].hasLab, labIds.has(id), `${id}: unexpected hasLab`)
  }
})

/* =========================================================================
 * 1. linear-regression：两组 OLS (a, b, SSE, R²) + models.js 对拍 + 奇异边界
 * ========================================================================= */

test('linear-regression oracle: reproduces both OLS fits (a, b, SSE, R²), uniqueness, and models.js', () => {
  const xs = [1, 2, 3, 4, 5]
  const yBase = [52, 58, 65, 69, 76]
  const yExt = [52, 58, 65, 69, 91]

  const base = oracleOlsSimple(xs, yBase)
  approxEqual(base.slope, 5.9, 1e-12, 'base slope')
  approxEqual(base.intercept, 46.3, 1e-12, 'base intercept')
  approxEqual(base.sse, 1.9, 1e-12, 'base SSE')
  approxEqual(base.r2, 0.9945714285714286, 1e-12, 'base R2')
  approxEqual(base.residuals.reduce((s, e) => s + e, 0), 0, 1e-12, 'base residual sum')

  const ext = oracleOlsSimple(xs, yExt)
  approxEqual(ext.slope, 8.9, 1e-12, 'extreme slope')
  approxEqual(ext.intercept, 40.3, 1e-12, 'extreme intercept')
  approxEqual(ext.sse, 97.9, 1e-12, 'extreme SSE')
  approxEqual(ext.r2, 0.89, 1e-12, 'extreme R2')
  approxEqual(ext.residuals.reduce((s, e) => s + e, 0), 0, 1e-12, 'extreme residual sum')

  // 过样本中心但非 OLS 的直线同样满足残差和为 0，但 SSE 严格大于最小二乘解
  for (const delta of [-2, -0.5, 0.5, 2]) {
    const altA = base.slope + delta
    const altB = base.meanY - altA * base.meanX
    const altRes = yBase.map((y, i) => y - (altA * xs[i] + altB))
    approxEqual(altRes.reduce((s, e) => s + e, 0), 0, 1e-12, `zero-sum alt line delta=${delta}`)
    const altSse = altRes.reduce((s, e) => s + e * e, 0)
    assert.ok(altSse > base.sse, `OLS SSE must be strictly minimal (delta=${delta})`)
  }

  // 交叉核对 web/src/university/models.js regression()
  const mBase = modelsRegression(5.9, 46.3, false)
  approxEqual(mBase.slope, base.slope, 1e-12, 'models.js base slope')
  approxEqual(mBase.intercept, base.intercept, 1e-12, 'models.js base intercept')
  approxEqual(mBase.sse, base.sse, 1e-12, 'models.js base SSE')
  assert.equal(mBase.isOptimal, true)
  approxEqual(mBase.prediction6, 6 * 5.9 + 46.3, 1e-12, 'models.js x=6 extrapolation')

  const mExt = modelsRegression(8.9, 40.3, true)
  approxEqual(mExt.slope, ext.slope, 1e-12, 'models.js extreme slope')
  approxEqual(mExt.intercept, ext.intercept, 1e-12, 'models.js extreme intercept')
  approxEqual(mExt.sse, ext.sse, 1e-12, 'models.js extreme SSE')
  assert.equal(mExt.isOptimal, true)

  // transferPractice：℃ 与 ℉ = 1.8×℃ 完全共线导致 X^T X 奇异不可逆
  const Xcollinear = [10, 15, 20, 25].map((c) => [1, c, 1.8 * c])
  const XtX = oracleMatMul(oracleTranspose(Xcollinear), Xcollinear)
  assert.equal(oracleInvertMatrix(XtX), null, 'exact unit conversion column must make X^T X singular')

  // 与卡片正文逐项对拍
  const card = RICH_CARD_BY_ID['linear-regression']
  const text = cardFullCaseText(card)
  for (const token of ['5.9', '46.3', '1.90', '0.9946', '8.9', '40.3', '97.90', '0.8900']) {
    assert.ok(text.includes(token), `linear-regression card missing ${token}`)
  }
})

/* =========================================================================
 * 2. residual：Cook 距离与帽子矩阵杠杆约束（含 h_ii = 1 未定义边界）
 * ========================================================================= */

test('residual oracle: Cook distance, hat-matrix leverage constraints, and h_ii=1 undefined boundary', () => {
  // 卡片核心数值：n=45, p=1（含截距 p+1=2）, h_{19,19} ≈ 0.89, |r_{19}| ≈ 0.85 -> D_{19} ≈ 2.9
  const cook19 = oracleCookDistance(0.85, 0.89, 1)
  approxEqual(cook19, 2.922840909090909, 1e-12, 'Cook D_19 exact')
  assert.equal(cook19.toFixed(1), '2.9')
  assert.ok(cook19 > 4 / 45 && cook19 > 1, 'D_19 exceeds both 4/n and 1')
  assert.ok(0.89 > (2 * (1 + 1)) / 45, 'h_19 exceeds 2(p+1)/n')

  // 独立构造 45 家门店（44 家投入 1–6 万 + 第 19 号店 32 万）检验帽子矩阵全部代数约束
  const n = 45
  const ads = Array.from({ length: n }, (_, i) => (i === 18 ? 32 : 1 + (5 * i) / 43))
  const X = ads.map((x) => [1, x])
  const Xt = oracleTranspose(X)
  const XtXInv = oracleInvertMatrix(oracleMatMul(Xt, X))
  assert.ok(XtXInv, '45-store design matrix should be full rank')
  const H = oracleMatMul(oracleMatMul(X, XtXInv), Xt)

  let trace = 0
  const leverages = []
  for (let i = 0; i < n; i++) {
    trace += H[i][i]
    leverages.push(H[i][i])
    assert.ok(H[i][i] >= 1 / n - 1e-12 && H[i][i] <= 1 + 1e-12, `h_${i} out of [1/n, 1]`)
    for (let j = 0; j < n; j++) {
      approxEqual(H[i][j], H[j][i], 1e-12, `H symmetry (${i},${j})`)
    }
  }
  approxEqual(trace, 2, 1e-11, 'trace(H) = p + 1')
  const H2 = oracleMatMul(H, H)
  for (let i = 0; i < n; i++) {
    approxEqual(H2[i][i], H[i][i], 1e-11, `H idempotence diag ${i}`)
  }
  const maxLevIdx = leverages.indexOf(Math.max(...leverages))
  assert.equal(maxLevIdx, 18, 'store #19 (32万) must hold the maximum leverage')
  assert.ok(leverages[18] > 0.8, `expected store #19 high leverage > 0.8, got ${leverages[18]}`)

  // transferPractice：单样本分类哑变量导致 h_ii = 1、e_i = 0、Cook 距离分母为 0（未定义）
  const Xdummy = [
    [1, 1, 0],
    [1, 2, 0],
    [1, 3, 0],
    [1, 4, 0],
    [1, 2, 1], // 唯一“机场旗舰店”观测
  ]
  const XtD = oracleTranspose(Xdummy)
  const HD = oracleMatMul(oracleMatMul(Xdummy, oracleInvertMatrix(oracleMatMul(XtD, Xdummy))), XtD)
  approxEqual(HD[4][4], 1, 1e-12, 'singleton dummy leverage must equal 1')
  assert.equal(oracleCookDistance(0, HD[4][4], 2), undefined, 'Cook D must be undefined at h_ii=1')
  assert.equal(oracleCookDistance(0, 1, 1), undefined, 'Cook D must be undefined at exact h_ii=1')

  const card = RICH_CARD_BY_ID.residual
  const text = cardFullCaseText(card)
  for (const token of ['45', '0.89', '0.85', '2.9', '1/n', 'p+1']) {
    assert.ok(text.includes(token), `residual card missing ${token}`)
  }
})

/* =========================================================================
 * 3. ridge：条件数 κ + 独立 L1/L2 求解 + 交叉核对 extraLabsMath.js 与 CausalPrologue.jsx
 * ========================================================================= */

test('ridge oracle: condition number, L1/L2 KKT optimality, extraLabsMath.js and CausalPrologue.jsx', () => {
  // 场景 1：卡片默认预设 ρ=0.85, λ=1.5, σ=1.0
  const defOracle = oracleRidgeLasso2D(1.5, 0.85, 1.0, REG_TRUE_BETA)
  const defLab = computeRegularizationPoint(1.5, 0.85, 1.0)
  const defPreset = REG_PRESETS.find((p) => p.id === 'high-collinearity')
  assert.equal(defPreset.rho, 0.85)
  assert.equal(defPreset.lambda, 1.5)

  approxEqual(defOracle.kappa, 37 / 3, 1e-12, 'default kappa = 37/3')
  approxEqual(defLab.conditionNumber, defOracle.kappa, 1e-12, 'extraLabsMath default kappa')
  approxEqual(defOracle.lamEff, 0.375, 1e-12, 'lamEff = 1.5 / 4')

  for (let j = 0; j < 2; j++) {
    approxEqual(defLab.ols[j], defOracle.ols[j], 1e-12, `default OLS[${j}]`)
    approxEqual(defLab.l2[j], defOracle.ridge[j], 1e-12, `default L2[${j}]`)
    approxEqual(defLab.l1[j], defOracle.lasso[j], 1e-9, `default L1[${j}]`)
  }
  assert.equal(defOracle.ols[0].toFixed(2), '3.67')
  assert.equal(defOracle.ols[1].toFixed(2), '-0.67')
  assert.equal(defOracle.ridge[0].toFixed(2), '1.87')
  assert.equal(defOracle.ridge[1].toFixed(2), '0.63')
  assert.equal(defOracle.lasso[0].toFixed(2), '2.73')
  assert.equal(defOracle.lasso[1], 0)

  // 独立校验 Lasso 一阶 KKT 条件：G β - b + lamEff * subgrad(β) = 0
  const g1 = defOracle.lasso[0] + 0.85 * defOracle.lasso[1] - defOracle.b[0]
  const g2 = 0.85 * defOracle.lasso[0] + defOracle.lasso[1] - defOracle.b[1]
  approxEqual(g1 + defOracle.lamEff * Math.sign(defOracle.lasso[0]), 0, 1e-11, 'Lasso KKT active dim 1')
  assert.ok(Math.abs(g2) <= defOracle.lamEff + 1e-11, 'Lasso KKT zero dim 2')

  // 场景 2：CausalPrologue.jsx 极端病态预设 ρ=0.95, σ=2.0, λ=0 vs λ=1.5
  const extPreset = REG_PRESETS.find((p) => p.id === 'ill-conditioned-explosion')
  assert.equal(extPreset.rho, 0.95)
  assert.equal(extPreset.noiseScale, 2.0)

  const extZeroOracle = oracleRidgeLasso2D(0, 0.95, 2.0, REG_TRUE_BETA)
  const extZeroLab = computeRegularizationPoint(0, 0.95, 2.0)
  const extPenOracle = oracleRidgeLasso2D(1.5, 0.95, 2.0, REG_TRUE_BETA)
  const extPenLab = computeRegularizationPoint(1.5, 0.95, 2.0)

  approxEqual(extZeroOracle.kappa, 39.0, 1e-12, 'extreme kappa')
  approxEqual(extZeroLab.conditionNumber, 39.0, 1e-12, 'extraLabsMath extreme kappa')
  approxEqual(extZeroOracle.ols[0], 11.0, 1e-11, 'extreme OLS[0]')
  approxEqual(extZeroOracle.ols[1], -8.0, 1e-11, 'extreme OLS[1]')
  approxEqual(extZeroLab.mseOls.val, extZeroOracle.valMseOls, 1e-12, 'extreme OLS val MSE')
  approxEqual(extPenLab.l2[0], extPenOracle.ridge[0], 1e-12, 'extreme L2[0]')
  approxEqual(extPenLab.l2[1], extPenOracle.ridge[1], 1e-12, 'extreme L2[1]')
  approxEqual(extPenLab.mseL2.val, extPenOracle.valMseRidge, 1e-12, 'extreme L2 val MSE')

  // 读取 CausalPrologue.jsx 原文交叉核对页面展示的每一项数值
  const prologueSrc = readFileSync(CAUSAL_PROLOGUE_PATH, 'utf8')
  const ridgeBlockMatch = prologueSrc.match(/function RidgePrologue[\s\S]*?\n\}/)
  assert.ok(ridgeBlockMatch, 'RidgePrologue component not found in CausalPrologue.jsx')
  const ridgePrologue = ridgeBlockMatch[0]
  assert.ok(ridgePrologue.includes('ρ = 0.95'), 'CausalPrologue missing rho=0.95')
  assert.ok(ridgePrologue.includes('κ = 39.0'), 'CausalPrologue missing kappa=39.0')
  assert.ok(ridgePrologue.includes('(11.00, −8.00)'), 'CausalPrologue missing OLS (11.00, −8.00)')
  assert.ok(
    ridgePrologue.includes(`(${extPenOracle.ridge[0].toFixed(2)}, ${extPenOracle.ridge[1].toFixed(2)})`),
    'CausalPrologue L2 pair mismatch',
  )
  assert.ok(
    ridgePrologue.includes(`${extZeroOracle.valMseOls.toFixed(2)} → ${extPenOracle.valMseRidge.toFixed(2)}`),
    'CausalPrologue validation MSE transition mismatch',
  )

  // 场景 3：低共线性过强惩罚反例（transferPractice: ρ=0.10, λ=6.0）
  const lowOracle = oracleRidgeLasso2D(6.0, 0.1, 1.0, REG_TRUE_BETA)
  const lowLab = computeRegularizationPoint(6.0, 0.1, 1.0)
  approxEqual(lowLab.mseOls.val, lowOracle.valMseOls, 1e-12, 'low-rho OLS val MSE')
  approxEqual(lowLab.mseL2.val, lowOracle.valMseRidge, 1e-12, 'low-rho L2 val MSE')
  approxEqual(lowLab.mseL1.val, lowOracle.valMseLasso, 1e-12, 'low-rho L1 val MSE')
  assert.ok(lowOracle.valMseRidge > lowOracle.valMseOls, 'strong L2 should worsen val MSE at rho=0.10')
  assert.ok(lowOracle.valMseLasso > lowOracle.valMseOls, 'strong L1 should worsen val MSE at rho=0.10')

  // 卡片正文核对
  const card = RICH_CARD_BY_ID.ridge
  const text = cardFullCaseText(card)
  for (const token of ['0.85', '12.33', '2.2', '0.8', '3.67', '0.67', '0.375', '1.5', '1.87', '0.63', '2.73']) {
    assert.ok(text.includes(token), `ridge card missing ${token}`)
  }
})

/* =========================================================================
 * 4. logistic：e^{0.22} 优势比与概率变换、完全可分 MLE 发散边界
 * ========================================================================= */

test('logistic oracle: exp(0.22) odds ratio, probability transforms, inverse identities, and separation', () => {
  const beta1 = 0.22
  const or = Math.exp(beta1)
  approxEqual(or, 1.2460767305873808, 1e-12, 'exp(0.22)')
  assert.equal(or.toFixed(2), '1.25')

  const pFrom02 = oracleSigmoid(oracleLogit(0.02) + beta1)
  approxEqual(pFrom02, 0.024799483097330658, 1e-12, 'p0=0.02 + 0.22 logit')
  assert.equal((pFrom02 * 100).toFixed(1), '2.5')

  const pFrom50 = oracleSigmoid(oracleLogit(0.5) + beta1)
  approxEqual(pFrom50, 0.5547792351072147, 1e-12, 'p0=0.50 + 0.22 logit')
  assert.equal((pFrom50 * 100).toFixed(1), '55.5')

  // 优势比恒定性 vs 相对风险比随基础概率变化
  const orCheck1 = (pFrom02 / (1 - pFrom02)) / (0.02 / 0.98)
  const orCheck2 = (pFrom50 / (1 - pFrom50)) / (0.5 / 0.5)
  approxEqual(orCheck1, or, 1e-12, 'OR invariant at p0=0.02')
  approxEqual(orCheck2, or, 1e-12, 'OR invariant at p0=0.50')
  const rr1 = pFrom02 / 0.02
  const rr2 = pFrom50 / 0.5
  assert.ok(Math.abs(rr1 - or) < Math.abs(rr2 - or), 'OR approximates RR closer for rare events')

  // symbols 例子：p = 0.75 时优势为 3
  approxEqual(0.75 / (1 - 0.75), 3, 1e-12, 'odds at p=0.75')

  // 互逆恒等式与开区间边界 (0, 1)
  for (const p of [0.001, 0.02, 0.12, 0.5, 0.75, 0.999]) {
    approxEqual(oracleSigmoid(oracleLogit(p)), p, 1e-12, `sigmoid(logit(${p}))`)
  }
  for (const z of [-20, -2, 0, 2, 20]) {
    const p = oracleSigmoid(z)
    assert.ok(p > 0 && p < 1, `sigmoid(${z}) strictly inside (0,1)`)
  }

  // transferPractice：完全线性可分（x<=35 -> 0, x>35 -> 1）时对数似然随 β1 → +∞ 单调逼近 0
  const sepData = [
    { x: 30, y: 0 },
    { x: 35, y: 0 },
    { x: 36, y: 1 },
    { x: 40, y: 1 },
  ]
  const logLik = (b1) => {
    const b0 = -35.5 * b1
    return sepData.reduce((s, { x, y }) => {
      const p = oracleSigmoid(b0 + b1 * x)
      return s + (y === 1 ? Math.log(p) : Math.log(1 - p))
    }, 0)
  }
  assert.ok(logLik(1) < logLik(5) && logLik(5) < logLik(20) && logLik(20) < 0)

  const card = RICH_CARD_BY_ID.logistic
  const text = cardFullCaseText(card)
  for (const token of ['0.22', '1.25', '2%', '2.5%', '50%', '55.5%']) {
    assert.ok(text.includes(token), `logistic card missing ${token}`)
  }
})

/* =========================================================================
 * 5. validation：交叉验证切分恒等式、LOOCV 与分组/滚动防泄露边界
 * ========================================================================= */

test('validation oracle: K-fold partition invariants, macro/micro equivalence, group and rolling boundaries', () => {
  const n = 100
  for (const K of [5, 10, n]) {
    const folds = Array.from({ length: K }, () => [])
    for (let i = 0; i < n; i++) folds[i % K].push(i)

    const seen = new Set()
    const sizes = folds.map((f) => f.length)
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, `K=${K} balanced folds`)
    for (const f of folds) {
      for (const idx of f) {
        assert.equal(seen.has(idx), false, `K=${K} fold overlap at ${idx}`)
        seen.add(idx)
      }
    }
    assert.equal(seen.size, n, `K=${K} covers all samples`)

    // 等大折上宏平均 CV_(K) 与全体样本外平均损失恒等
    const losses = Array.from({ length: n }, (_, i) => ((i * 13) % 17) / 17)
    const macroCv =
      folds.reduce((sumFold, f) => sumFold + f.reduce((s, idx) => s + losses[idx], 0) / f.length, 0) / K
    const microLoss = losses.reduce((s, v) => s + v, 0) / n
    approxEqual(macroCv, microLoss, 1e-12, `K=${K} macro==micro loss`)
  }

  // 分组 5 折边界（120 患者 × 10 条随访 = 1200 行）：同一患者不得同时出现在训练折与验证折
  const rows = []
  for (let pid = 0; pid < 120; pid++) {
    for (let v = 0; v < 10; v++) rows.push({ rowId: pid * 10 + v, pid })
  }
  assert.equal(rows.length, 1200)
  for (let k = 0; k < 5; k++) {
    const valRows = rows.filter((r) => r.pid % 5 === k)
    const trRows = rows.filter((r) => r.pid % 5 !== k)
    const valPids = new Set(valRows.map((r) => r.pid))
    assert.ok(trRows.every((r) => !valPids.has(r.pid)), `Group fold ${k} leaked patient ID`)
    assert.equal(valRows.length, 240)
  }

  // 时序滚动切分边界：训练最大时间索引严格小于验证最小时间索引（禁止前视泄露）
  const T = 60
  const horizon = 6
  for (let origin = 36; origin + horizon <= T; origin += 6) {
    const maxTrainT = origin - 1
    const minValT = origin
    assert.ok(maxTrainT < minValT, `rolling origin ${origin} violates causality`)
  }

  const card = RICH_CARD_BY_ID.validation
  const text = cardFullCaseText(card)
  for (const token of ['120', '1200', '94%', '76%', 'Group 5-Fold']) {
    assert.ok(text.includes(token), `validation card missing ${token}`)
  }
})

/* =========================================================================
 * 6. classification：TP=0,FP=0,FN=10,TN=990 计数式 F1=0 与新 ROBIN 口径断言
 * ========================================================================= */

test('classification oracle: confusion-matrix identities, 99% trap, and ROBIN 2TP+FP+FN / TP=FP=FN=0 contract', () => {
  const trap = oracleConfusionMetrics({ tp: 0, fp: 0, fn: 10, tn: 990 })
  assert.equal(trap.total, 1000)
  approxEqual(trap.accuracy, 0.99, 1e-12, 'trap Accuracy = 99%')
  approxEqual(trap.recall, 0, 1e-12, 'trap Recall = 0%')
  assert.equal(trap.precision, undefined, 'trap Precision is undefined (0/0)')
  assert.equal(trap.f1Count, 0, 'trap count-form F1 = 2TP/(2TP+FP+FN) = 0')
  assert.equal(trap.f1Harmonic, undefined, 'harmonic form is 0/0 when Precision is undefined')

  // 正例非空时计数式 F1 与调和平均 F1 恒等
  for (const c of [
    { tp: 8, fp: 2, fn: 2, tn: 988 },
    { tp: 10, fp: 40, fn: 0, tn: 950 },
    { tp: 1, fp: 0, fn: 99, tn: 900 },
  ]) {
    const m = oracleConfusionMetrics(c)
    approxEqual(m.f1Count, m.f1Harmonic, 1e-12, `F1 identity ${JSON.stringify(c)}`)
  }

  // 全零退化边界：TP = FP = FN = 0 时 2TP + FP + FN = 0，计数式 F1 亦未定义
  const allNeg = oracleConfusionMetrics({ tp: 0, fp: 0, fn: 0, tn: 1000 })
  assert.equal(allNeg.precision, undefined)
  assert.equal(allNeg.recall, undefined)
  assert.equal(allNeg.f1Count, undefined)

  // 按最新 ROBIN 口径校验卡片文本：须包含 2TP+FP+FN 计数形式与 TP=FP=FN=0 条件
  // 不再依赖旧「严格未定义」混写句
  const card = RICH_CARD_BY_ID.classification
  const norm = normalizeFormulaText(cardFullCaseText(card))
  for (const token of ['TP=0', 'FP=0', 'FN=10', 'TN=990', '99%', '0%', 'F1=0', '0/10=0']) {
    assert.ok(norm.includes(token), `classification card missing normalized token ${token}`)
  }
  assert.ok(
    norm.includes('Precision未定义') || norm.includes('精确率未定义'),
    'classification card must state Precision is undefined when TP+FP=0',
  )
  assert.ok(norm.includes('2TP+FP+FN'), 'classification card must state counting form denominator 2TP+FP+FN')
  assert.ok(norm.includes('TP=FP=FN=0'), 'classification card must state F1 undefined condition TP=FP=FN=0')
})

/* =========================================================================
 * 7. decision-tree：交叉调用 batch4LabsMath.js 默认预设 + 不纯度 + 阶梯外推边界
 * ========================================================================= */

test('decision-tree oracle: matches batch4LabsMath default preset (noisy-quadrants, minSamplesLeaf=1, gini)', () => {
  // 独立不纯度公式核对
  const pure = [{ y: 1 }, { y: 1 }, { y: 1 }]
  const half = [{ y: 0 }, { y: 1 }]
  const skew = [{ y: 0 }, { y: 0 }, { y: 0 }, { y: 1 }]
  approxEqual(computeImpurity(pure, 'gini'), 0, 1e-12, 'pure gini')
  approxEqual(computeImpurity(pure, 'entropy'), 0, 1e-12, 'pure entropy')
  approxEqual(computeImpurity(half, 'gini'), 0.5, 1e-12, 'balanced binary gini max 1-1/K')
  approxEqual(computeImpurity(half, 'entropy'), 1.0, 1e-12, 'balanced binary entropy')
  approxEqual(computeImpurity(skew, 'gini'), 1 - 0.75 ** 2 - 0.25 ** 2, 1e-12, 'skew gini')
  approxEqual(
    computeImpurity(skew, 'entropy'),
    -(0.75 * Math.log2(0.75) + 0.25 * Math.log2(0.25)),
    1e-12,
    'skew entropy',
  )

  // Batch4UniversityLabs.jsx 默认参数：noisy-quadrants, minSamplesLeaf=1, criterion='gini', seed=2026
  const { dataset, rows } = computeDepthComplexityCurve('noisy-quadrants', {
    minSamplesLeaf: 1,
    criterion: 'gini',
    seed: 2026,
  })
  const byDepth = Object.fromEntries(rows.map((r) => [r.depth, r]))
  assert.equal((byDepth[1].trainAcc * 100).toFixed(1), '72.7')
  assert.equal((byDepth[1].valAcc * 100).toFixed(1), '78.9')
  assert.equal(byDepth[3].leafCount, 8)
  assert.equal((byDepth[3].trainAcc * 100).toFixed(1), '87.3')
  assert.equal((byDepth[3].valAcc * 100).toFixed(1), '83.3')
  assert.equal(byDepth[5].leafCount, 18)
  assert.equal(byDepth[6].leafCount, 19)
  assert.equal((byDepth[5].trainAcc * 100).toFixed(1), '97.3')
  assert.equal((byDepth[5].valAcc * 100).toFixed(1), '82.2')
  assert.equal((byDepth[5].gap * 100).toFixed(1), '15.1')
  assert.equal((byDepth[6].trainAcc * 100).toFixed(1), '97.3')
  assert.equal((byDepth[6].valAcc * 100).toFixed(1), '82.2')
  assert.equal((byDepth[6].gap * 100).toFixed(1), '15.1')

  // 训练准确率随深度单调不降；验证准确率在深度 3 达峰后回落
  assert.ok(byDepth[1].trainAcc <= byDepth[3].trainAcc && byDepth[3].trainAcc <= byDepth[5].trainAcc)
  assert.ok(byDepth[3].valAcc > byDepth[1].valAcc && byDepth[3].valAcc > byDepth[5].valAcc)

  // 外推平坦常数边界（transferPractice）：超出训练最高 x1 后预测值锁定不变
  const model = trainDecisionTree2D(dataset.train, { maxDepth: 3, minSamplesLeaf: 1, criterion: 'gini' })
  const maxX1 = Math.max(...dataset.train.map((p) => p.x1))
  const predAtMax = predictTreePoint(model.root, { x1: maxX1, x2: 7.0 })
  assert.equal(predictTreePoint(model.root, { x1: maxX1 + 5, x2: 7.0 }), predAtMax)
  assert.equal(predictTreePoint(model.root, { x1: maxX1 + 50, x2: 7.0 }), predAtMax)

  const card = RICH_CARD_BY_ID['decision-tree']
  const text = cardFullCaseText(card)
  for (const token of ['72.7%', '78.9%', '83.3%', '87.3%', '97.3%', '82.2%', '15.1%', '8 叶', '18–19 叶']) {
    assert.ok(text.includes(token), `decision-tree card missing ${token}`)
  }
})

/* =========================================================================
 * 8. kmeans：交叉调用 batch2LabsMath.js 默认预设 + 独立纯度/SSE 校验
 * ========================================================================= */

test('kmeans oracle: matches batch2LabsMath unscaled default preset (purity 12/18 vs 18/18) and SSE', () => {
  const ds = KMEANS_DATASETS.unscaled
  const pts = ds.points
  assert.equal(pts.length, 18)
  const truth = pts.map((p) => p.group)

  // Batch2UniversityLabs.jsx 默认参数：datasetId='unscaled', k=3, initMethod='kmeans++', seed=42
  const rawTrace = runKMeansTrace({ points: pts, k: 3, initMethod: 'kmeans++', seed: 42, standardize: false })
  const stdTrace = runKMeansTrace({ points: pts, k: 3, initMethod: 'kmeans++', seed: 42, standardize: true })

  const rawPurity = oracleClusterPurity(rawTrace.finalAssignments, truth)
  const stdPurity = oracleClusterPurity(stdTrace.finalAssignments, truth)
  assert.equal(rawPurity.matched, 12)
  assert.equal(rawPurity.purity.toFixed(2), '0.67')
  assert.equal(stdPurity.matched, 18)
  assert.equal(stdPurity.purity.toFixed(2), '1.00')

  // 独立重算工作空间 SSE，并核验迭代过程 SSE 单调不增
  for (const [label, tr] of [['raw', rawTrace], ['std', stdTrace]]) {
    const workPts = tr.scaling.points
    let manualSse = 0
    for (let i = 0; i < workPts.length; i++) {
      const c = tr.finalCentroids[tr.finalAssignments[i]]
      manualSse += (workPts[i].x - c.x) ** 2 + (workPts[i].y - c.y) ** 2
    }
    approxEqual(tr.finalSSE, manualSse, 1e-3, `${label} final SSE`)

    const sseSeq = tr.steps.filter((s) => s.sse !== null).map((s) => s.sse)
    for (let i = 1; i < sseSeq.length; i++) {
      assert.ok(sseSeq[i] <= sseSeq[i - 1] + 1e-4, `${label} SSE increased at step ${i}: ${sseSeq}`)
    }
  }

  // transferPractice：日均客流 [500, 25000] 与换乘线路 [1, 12] 的平方差垄断比例 > 99.99%
  const dxSq = (25000 - 500) ** 2
  const dySq = (12 - 1) ** 2
  assert.ok(dxSq / (dxSq + dySq) > 0.9999, 'traffic squared range dominates > 99.99% of Euclidean distance')

  const card = RICH_CARD_BY_ID.kmeans
  const text = cardFullCaseText(card)
  for (const token of ['18 条', '0.67', '12/18', '1.00', '18/18']) {
    assert.ok(text.includes(token), `kmeans card missing ${token}`)
  }
})

/* =========================================================================
 * 9. pca：独立 2×2 特征分解（相关矩阵特征值/载荷）+ 交叉核对 batch3LabsMath.js
 * ========================================================================= */

test('pca oracle: 2x2 correlation/covariance eigenvalues, loadings, orthogonality, and scale-hijack preset', () => {
  // Batch3UniversityLabs.jsx 默认预设：datasetId='scale-hijack'
  const rawPrep = preparePcaData('scale-hijack', false)
  const stdPrep = preparePcaData('scale-hijack', true)
  assert.equal(rawPrep.points.length, 60)

  const n = rawPrep.points.length
  const covOf = (pts) => {
    let sxx = 0
    let syy = 0
    let sxy = 0
    for (const p of pts) {
      sxx += p.x * p.x
      syy += p.y * p.y
      sxy += p.x * p.y
    }
    return [sxx / (n - 1), sxy / (n - 1), syy / (n - 1)]
  }

  // 未标准化协方差矩阵独立特征分解
  const [cxx, cxy, cyy] = covOf(rawPrep.points)
  const rawEig = oracleEigenSym2x2(cxx, cxy, cyy)
  const rawLab = computePca2D(rawPrep.points)
  approxEqual(rawLab.lambda1, rawEig.lam1, 1e-6, 'raw lambda1')
  approxEqual(rawLab.lambda2, rawEig.lam2, 1e-6, 'raw lambda2')
  approxEqual(rawLab.pc1AngleDeg, rawEig.angleDeg, 1e-9, 'raw PC1 angle')
  assert.equal(rawEig.angleDeg.toFixed(1), '0.1')
  assert.equal(rawEig.v1[0].toFixed(3), '1.000')
  assert.equal(rawEig.v1[1].toFixed(3), '0.001')

  // 标准化相关矩阵 [[1, r], [r, 1]] 精确解析解：λ_1 = 1 + |r|, λ_2 = 1 - |r|, w_1 = [1/√2, 1/√2]
  const [rxx, r, ryy] = covOf(stdPrep.points)
  approxEqual(rxx, 1, 1e-12, 'corr diag (1,1)')
  approxEqual(ryy, 1, 1e-12, 'corr diag (2,2)')
  assert.equal(r.toFixed(2), '0.86')

  const stdEig = oracleEigenSym2x2(1, r, 1)
  const stdLab = computePca2D(stdPrep.points)
  approxEqual(stdEig.lam1, 1 + Math.abs(r), 1e-12, 'exact corr lambda1 = 1+|r|')
  approxEqual(stdEig.lam2, 1 - Math.abs(r), 1e-12, 'exact corr lambda2 = 1-|r|')
  approxEqual(stdEig.evr1, (1 + Math.abs(r)) / 2, 1e-12, 'exact corr EVR1')
  approxEqual(stdLab.evr1, stdEig.evr1, 1e-12, 'batch3LabsMath standardized EVR1')
  approxEqual(stdEig.angleDeg, 45.0, 1e-12, 'standardized PC1 angle 45°')
  approxEqual(stdEig.v1[0], Math.SQRT1_2, 1e-12, 'loading w1[0]')
  approxEqual(stdEig.v1[1], Math.SQRT1_2, 1e-12, 'loading w1[1]')
  assert.equal((stdEig.evr1 * 100).toFixed(2), '93.06')
  // 单位范数与正交性
  approxEqual(Math.hypot(stdEig.v1[0], stdEig.v1[1]), 1, 1e-12, '||w1|| = 1')
  approxEqual(Math.hypot(stdEig.v2[0], stdEig.v2[1]), 1, 1e-12, '||w2|| = 1')
  approxEqual(stdEig.v1[0] * stdEig.v2[0] + stdEig.v1[1] * stdEig.v2[1], 0, 1e-12, 'w1 ⊥ w2')

  // 投影方差 + 重构均方误差 = 总方差 守恒，且 45° 处方差最大
  let maxProjVar = -Infinity
  let bestDeg = -1
  for (const deg of [0, 18, 45, 90, 135]) {
    const res = evaluateProjectionAngle(stdPrep.points, deg)
    approxEqual(res.projectedVariance + res.reconstructionMse, 2, 1e-12, `variance conservation at ${deg}°`)
    if (res.projectedVariance > maxProjVar) {
      maxProjVar = res.projectedVariance
      bestDeg = deg
    }
  }
  assert.equal(bestDeg, 45)
  approxEqual(maxProjVar, 1 + r, 1e-12, 'max projected variance equals lambda1')

  const card = RICH_CARD_BY_ID.pca
  const text = cardFullCaseText(card)
  for (const token of ['60 名', '0.86', '0.1°', '[1.000, 0.001]', '45.0°', '[0.707, 0.707]', '93.06%']) {
    assert.ok(text.includes(token), `pca card missing ${token}`)
  }
})

/* =========================================================================
 * 10. decomposition：加法/乘法分解恒等式、对数等价与正值定义域边界
 * ========================================================================= */

test('decomposition oracle: additive/multiplicative identities, log equivalence, ratios, and y_t > 0 boundary', () => {
  const m = 4
  const T = [10, 11, 12, 13, 14, 15, 16, 17]
  const SAdd = [-2, 3, 1, -2, -2, 3, 1, -2]
  const RAdd = [0.2, -0.3, 0.1, 0.0, -0.1, 0.2, -0.2, 0.1]
  const yAdd = T.map((t, i) => t + SAdd[i] + RAdd[i])

  for (let i = 0; i < T.length; i++) {
    approxEqual(T[i] + SAdd[i] + RAdd[i], yAdd[i], 1e-12, `additive identity i=${i}`)
  }
  approxEqual(SAdd.slice(0, m).reduce((a, b) => a + b, 0) / m, 0, 1e-12, 'additive seasonal mean 0')

  const SMul = [0.83, 1.17, 1.05, 0.95, 0.83, 1.17, 1.05, 0.95]
  const RMul = [1.01, 0.99, 1.02, 0.98, 1.0, 1.01, 0.99, 1.0]
  const yMul = T.map((t, i) => t * SMul[i] * RMul[i])
  for (let i = 0; i < T.length; i++) {
    approxEqual(Math.log(yMul[i]), Math.log(T[i]) + Math.log(SMul[i]) + Math.log(RMul[i]), 1e-12, `log identity i=${i}`)
  }
  approxEqual(SMul.slice(0, m).reduce((a, b) => a + b, 0) / m, 1, 1e-12, 'multiplicative seasonal mean 1')

  // 定义域边界：含零或负值时 ln(y_t) 未定义（非有限数）
  assert.equal(Number.isFinite(Math.log(0)), false)
  assert.equal(Number.isFinite(Math.log(-5)), false)

  // 卡片核心案例比率核对：10–14（均值 12）与 30–42（均值 36）均对应比率 0.83–1.17
  approxEqual(10 / 12, 0.8333333333333334, 1e-12, 'low-season ratio early')
  approxEqual(14 / 12, 1.1666666666666667, 1e-12, 'peak-season ratio early')
  approxEqual(30 / 36, 10 / 12, 1e-12, 'low-season ratio invariant')
  approxEqual(42 / 36, 14 / 12, 1e-12, 'peak-season ratio invariant')

  const card = RICH_CARD_BY_ID.decomposition
  const text = cardFullCaseText(card)
  for (const token of ['y_t > 0', 'm ≥ 2', '0.83–1.17']) {
    assert.ok(text.includes(token), `decomposition card missing ${token}`)
  }
})

/* =========================================================================
 * 11. smoothing：Holt–Winters 季节回绕、α=1 朴素退化与阻尼收敛恒等式
 * ========================================================================= */

test('smoothing oracle: Holt-Winters recursion, seasonal wrap, naive degeneracy, and damped asymptote', () => {
  const m = 12
  const seasonalIndex = (t, h) => t + h - m * (Math.floor((h - 1) / m) + 1)
  for (let h = 1; h <= 36; h++) {
    const idx = seasonalIndex(60, h)
    assert.ok(idx >= 60 - m + 1 && idx <= 60, `h=${h} wrapped index ${idx} outside last cycle`)
  }
  assert.equal(seasonalIndex(60, 1), 49)
  assert.equal(seasonalIndex(60, 12), 60)
  assert.equal(seasonalIndex(60, 13), 49)
  assert.equal(seasonalIndex(60, 24), 60)

  // α=1, β=0, γ=0, b=0, s=0 退化为朴素法 ŷ_{t+h|t} = y_t
  const naive = oracleHwAdditiveStep({ y: 123, lPrev: 80, bPrev: 0, sLag: 0, alpha: 1, beta: 0, gamma: 0 })
  approxEqual(naive.l, 123, 1e-12, 'alpha=1 level equals y_t')
  approxEqual(naive.b, 0, 1e-12, 'beta=0 trend stays 0')
  approxEqual(naive.s, 0, 1e-12, 'gamma=0 seasonal stays 0')

  // α=β=γ=0 冻结旧状态
  const frozen = oracleHwAdditiveStep({ y: 999, lPrev: 80, bPrev: 2, sLag: 5, alpha: 0, beta: 0, gamma: 0 })
  approxEqual(frozen.l, 82, 1e-12, 'alpha=0 propagates lPrev+bPrev')
  approxEqual(frozen.b, 2, 1e-12, 'beta=0 freezes trend')
  approxEqual(frozen.s, 5, 1e-12, 'gamma=0 freezes season')

  // 卡片核心参数凸性（0 < α, β, γ, φ < 1）及阻尼趋势有限极限 vs 无阻尼发散
  const params = { alpha: 0.28, beta: 0.06, gamma: 0.15, phi: 0.92 }
  for (const [k, v] of Object.entries(params)) {
    assert.ok(v > 0 && v < 1, `${k}=${v} must lie strictly in (0,1)`)
  }
  const conv = oracleHwAdditiveStep({ y: 140, lPrev: 100, bPrev: 3, sLag: 10, ...params })
  const lo = Math.min(140 - 10, 100 + 3)
  const hi = Math.max(140 - 10, 100 + 3)
  assert.ok(conv.l >= lo && conv.l <= hi, 'level update must be a convex combination')

  const dampedSum = (h, phi) => {
    let s = 0
    for (let j = 1; j <= h; j++) s += phi ** j
    return s
  }
  const asym = params.phi / (1 - params.phi)
  approxEqual(dampedSum(104, params.phi), asym * (1 - params.phi ** 104), 1e-12, 'damped geometric sum')
  assert.ok(dampedSum(104, params.phi) < asym && asym < 104, 'damped 104-step gain << undamped 104')

  const card = RICH_CARD_BY_ID.smoothing
  const text = cardFullCaseText(card)
  for (const token of ['α=0.28', 'β=0.06', 'γ=0.15', 'φ=0.92', '104']) {
    assert.ok(text.includes(token), `smoothing card missing ${token}`)
  }
})

/* =========================================================================
 * 12. arima：n_eff = 60 - 12 - 1 = 47、差分可交换性与过度差分 ρ_1 = -0.5 恒等式
 * ========================================================================= */

test('arima oracle: n_eff=47, differencing commutativity, and over-differencing variance/ACF identity', () => {
  const n = 60
  const m = 12
  const d = 1
  const D = 1
  const series = Array.from({ length: n }, (_, t) => 100 + 0.5 * t + 10 * Math.sin((2 * Math.PI * t) / m) + Math.cos(t * 1.7))

  // 路径 A：先季节差分（lag 12）再常规差分（lag 1）
  const pathA = oracleDiff(oracleDiff(series, m), d)
  // 路径 B：先常规差分（lag 1）再季节差分（lag 12）
  const pathB = oracleDiff(oracleDiff(series, d), m)

  assert.equal(pathA.length, 47)
  assert.equal(pathB.length, 47)
  assert.equal(n - d - D * m, 47)
  for (let i = 0; i < pathA.length; i++) {
    approxEqual(pathA[i], pathB[i], 1e-12, `differencing commutativity at i=${i}`)
  }

  // 过度差分恒等式：对白噪声 ε_t (方差 σ²) 再做一次差分 w_t = ε_t - ε_{t-1}，方差倍增为 2σ² 且 ρ_1 = -0.5
  const epsVar = 1
  const diffVar = 2 * epsVar
  const covLag1 = -epsVar
  approxEqual(diffVar / epsVar, 2, 1e-12, 'over-differencing doubles variance')
  approxEqual(covLag1 / diffVar, -0.5, 1e-12, 'over-differencing lag-1 ACF = -0.5')

  const card = RICH_CARD_BY_ID.arima
  const text = cardFullCaseText(card)
  for (const token of ['60 个月', 'm = 12', 'd = 1', 'D = 1', 'n_eff = 60 − 12 − 1 = 47', '−0.5']) {
    assert.ok(text.includes(token), `arima card missing ${token}`)
  }
})
