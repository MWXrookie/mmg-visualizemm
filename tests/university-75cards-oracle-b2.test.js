import test from 'node:test'
import assert from 'node:assert/strict'
import katex from 'katex'
import { CARD_BY_ID } from '../web/src/university/catalog.js'
import { RICH_CARD_BY_ID } from '../web/src/university/cards-rich/index.js'

const BATCH2_TARGET_IDS = ['variance', 'contingency', 'correlation', 'poisson', 'clt']
const BATCH3_TARGET_IDS = [
  'median',
  'expectation',
  'convergence',
  'residual-basics',
  'interaction',
  'count-regression',
  'dictionary',
  'factorial',
]
const ALL_TARGET_IDS = [...BATCH2_TARGET_IDS, ...BATCH3_TARGET_IDS]

// ── 独立纯 JS 参考数学算法 ──────────────────────────────────────────────────

function mean(xs) {
  assert.ok(Array.isArray(xs) && xs.length > 0, 'mean 需要非空数组')
  let sum = 0
  for (const x of xs) sum += x
  return sum / xs.length
}

function sumOfSquares(xs) {
  const mu = mean(xs)
  let ss = 0
  for (const x of xs) {
    const d = x - mu
    ss += d * d
  }
  return ss
}

function variancePop(xs) {
  return sumOfSquares(xs) / xs.length
}

function varianceSample(xs) {
  assert.ok(xs.length >= 2, '样本方差需要 n >= 2')
  return sumOfSquares(xs) / (xs.length - 1)
}

function sdPop(xs) {
  return Math.sqrt(variancePop(xs))
}

function sdSample(xs) {
  return Math.sqrt(varianceSample(xs))
}

function median(xs) {
  assert.ok(Array.isArray(xs) && xs.length > 0, 'median 需要非空数组')
  const sorted = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

// 含端点线性插值分位法（R Type 7 / NumPy linear / Excel INC）
function quantileLinear(xs, p) {
  assert.ok(p >= 0 && p <= 1, '分位点 p 必须在 [0, 1]')
  const sorted = [...xs].sort((a, b) => a - b)
  const h = p * (sorted.length - 1)
  const lo = Math.floor(h)
  const hi = Math.ceil(h)
  if (lo === hi) return sorted[lo]
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo])
}

// 不含端点分位法（R Type 6 / Excel EXC），用于核对为何必须声明含端点口径
function quantileExclusive(xs, p) {
  const sorted = [...xs].sort((a, b) => a - b)
  const h = p * (sorted.length + 1) - 1
  if (h <= 0) return sorted[0]
  if (h >= sorted.length - 1) return sorted[sorted.length - 1]
  const lo = Math.floor(h)
  const hi = Math.ceil(h)
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo])
}

function iqrLinear(xs) {
  return quantileLinear(xs, 0.75) - quantileLinear(xs, 0.25)
}

function averageRanks(xs) {
  const indexed = xs.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v)
  const ranks = new Array(xs.length)
  for (let i = 0; i < indexed.length;) {
    let j = i
    while (j < indexed.length && indexed[j].v === indexed[i].v) j += 1
    const avgRank = (i + 1 + j) / 2
    for (let k = i; k < j; k += 1) ranks[indexed[k].i] = avgRank
    i = j
  }
  return ranks
}

function pearsonR(xs, ys) {
  assert.equal(xs.length, ys.length, 'pearsonR 两列长度须一致')
  const mx = mean(xs)
  const my = mean(ys)
  let num = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < xs.length; i += 1) {
    const dx = xs[i] - mx
    const dy = ys[i] - my
    num += dx * dy
    sxx += dx * dx
    syy += dy * dy
  }
  if (sxx === 0 || syy === 0) return NaN
  return num / Math.sqrt(sxx * syy)
}

function spearmanRho(xs, ys) {
  return pearsonR(averageRanks(xs), averageRanks(ys))
}

function logFactorial(k) {
  let acc = 0
  for (let i = 2; i <= k; i += 1) acc += Math.log(i)
  return acc
}

function poissonPmf(k, lambda) {
  assert.ok(Number.isInteger(k) && k >= 0, 'k 须为非负整数')
  assert.ok(lambda > 0, 'lambda 须为正数')
  return Math.exp(k * Math.log(lambda) - lambda - logFactorial(k))
}

function poissonTailGe(k, lambda) {
  let cdfBelow = 0
  for (let i = 0; i < k; i += 1) cdfBelow += poissonPmf(i, lambda)
  return 1 - cdfBelow
}

// Abramowitz & Stegun 7.1.26 高精度 erf 近似（最大绝对误差 < 1.5e-7）
function erf(x) {
  const sign = x < 0 ? -1 : 1
  const ax = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * ax)
  const poly =
    (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
  return sign * (1 - poly * Math.exp(-ax * ax))
}

function normalTwoSidedP(z) {
  return 1 - erf(Math.abs(z) / Math.SQRT2)
}

// 求解线性方程组 A * beta = b（高斯消元，主元选择）
function solveLinearSystem(matrix, rhs) {
  const n = rhs.length
  const a = matrix.map((row, i) => [...row, rhs[i]])
  for (let col = 0; col < n; col += 1) {
    let pivot = col
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r
    }
    assert.ok(Math.abs(a[pivot][col]) > 1e-12, '设计矩阵奇异')
    if (pivot !== col) [a[col], a[pivot]] = [a[pivot], a[col]]
    const diag = a[col][col]
    for (let c = col; c <= n; c += 1) a[col][c] /= diag
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue
      const factor = a[r][col]
      for (let c = col; c <= n; c += 1) a[r][c] -= factor * a[col][c]
    }
  }
  return a.map((row) => row[n])
}

function fitOls(designRows, ys) {
  const p = designRows[0].length
  const xtx = Array.from({ length: p }, () => new Array(p).fill(0))
  const xty = new Array(p).fill(0)
  for (let i = 0; i < designRows.length; i += 1) {
    const row = designRows[i]
    for (let j = 0; j < p; j += 1) {
      xty[j] += row[j] * ys[i]
      for (let k = 0; k < p; k += 1) xtx[j][k] += row[j] * row[k]
    }
  }
  const beta = solveLinearSystem(xtx, xty)
  const fitted = designRows.map((row) => row.reduce((acc, v, j) => acc + v * beta[j], 0))
  const residuals = ys.map((y, i) => y - fitted[i])
  const sse = residuals.reduce((acc, e) => acc + e * e, 0)
  return { beta, fitted, residuals, sse }
}

// 从卡片文本按正则提取单个数值
function extractNumber(text, pattern, label) {
  const m = text.match(pattern)
  assert.ok(m, '未能在卡片文本中匹配到数值: ' + label + ' | 文本: ' + text)
  const value = Number(m[1])
  assert.ok(Number.isFinite(value), '提取值非有限数: ' + label + ' -> ' + m[1])
  return value
}

function extractSignedNumber(text, pattern, label) {
  const m = text.match(pattern)
  assert.ok(m, '未能在卡片文本中匹配到有符号数值: ' + label + ' | 文本: ' + text)
  const normalized = m[1].replaceAll('−', '-')
  const value = Number(normalized)
  assert.ok(Number.isFinite(value), '提取有符号值非有限数: ' + label + ' -> ' + m[1])
  return value
}

function assertClose(actual, expected, tol, label) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    label + ' 不一致: actual=' + actual + ', expected=' + expected + ', tol=' + tol,
  )
}

function leftJoin(leftRows, rightRows, key) {
  const index = new Map()
  for (const r of rightRows) {
    if (!index.has(r[key])) index.set(r[key], [])
    index.get(r[key]).push(r)
  }
  const out = []
  for (const l of leftRows) {
    const matches = index.get(l[key])
    if (!matches || matches.length === 0) {
      out.push({ ...l })
    } else {
      for (const r of matches) out.push({ ...l, ...r })
    }
  }
  return out
}

function uniqueKeyCount(rows, key) {
  return new Set(rows.map((r) => r[key])).size
}

// 平衡三阶数组 y[i][j][k]（因素 A × 因素 B × 区组）和为零效应分解
function decomposeFactorial(yGrid) {
  const I = yGrid.length
  const J = yGrid[0].length
  const K = yGrid[0][0].length
  let totalSum = 0
  for (let i = 0; i < I; i += 1) {
    for (let j = 0; j < J; j += 1) {
      for (let k = 0; k < K; k += 1) totalSum += yGrid[i][j][k]
    }
  }
  const grandMean = totalSum / (I * J * K)

  const aMeans = Array.from({ length: I }, (_, i) => {
    let s = 0
    for (let j = 0; j < J; j += 1) for (let k = 0; k < K; k += 1) s += yGrid[i][j][k]
    return s / (J * K)
  })
  const bMeans = Array.from({ length: J }, (_, j) => {
    let s = 0
    for (let i = 0; i < I; i += 1) for (let k = 0; k < K; k += 1) s += yGrid[i][j][k]
    return s / (I * K)
  })
  const kMeans = Array.from({ length: K }, (_, k) => {
    let s = 0
    for (let i = 0; i < I; i += 1) for (let j = 0; j < J; j += 1) s += yGrid[i][j][k]
    return s / (I * J)
  })
  const abMeans = Array.from({ length: I }, (_, i) =>
    Array.from({ length: J }, (_, j) => {
      let s = 0
      for (let k = 0; k < K; k += 1) s += yGrid[i][j][k]
      return s / K
    }),
  )

  const alpha = aMeans.map((m) => m - grandMean)
  const beta = bMeans.map((m) => m - grandMean)
  const block = kMeans.map((m) => m - grandMean)
  const ab = Array.from({ length: I }, (_, i) =>
    Array.from({ length: J }, (_, j) => abMeans[i][j] - aMeans[i] - bMeans[j] + grandMean),
  )

  let sst = 0
  let ssa = 0
  let ssb = 0
  let ssab = 0
  let ssBlock = 0
  let sse = 0
  for (let i = 0; i < I; i += 1) ssa += J * K * alpha[i] ** 2
  for (let j = 0; j < J; j += 1) ssb += I * K * beta[j] ** 2
  for (let k = 0; k < K; k += 1) ssBlock += I * J * block[k] ** 2
  for (let i = 0; i < I; i += 1) {
    for (let j = 0; j < J; j += 1) {
      ssab += K * ab[i][j] ** 2
      for (let k = 0; k < K; k += 1) {
        sst += (yGrid[i][j][k] - grandMean) ** 2
        const e = yGrid[i][j][k] - (grandMean + alpha[i] + beta[j] + ab[i][j] + block[k])
        sse += e * e
      }
    }
  }
  return { grandMean, alpha, beta, ab, block, sst, ssa, ssb, ssab, ssBlock, sse }
}

// ── 注册表与真实生效 schema 校验 ────────────────────────────────────────────

test('注册表防阴影校验：13 张目标卡均来自 RICH_CARD_BY_ID 生效视图', () => {
  for (const id of ALL_TARGET_IDS) {
    assert.ok(CARD_BY_ID.has(id), 'catalog.js 缺少卡片: ' + id)
    const card = RICH_CARD_BY_ID[id]
    assert.ok(card && typeof card === 'object', 'RICH_CARD_BY_ID 缺少卡片: ' + id)
    assert.equal(card.id, id, 'card.id 与注册键不一致: ' + id)
  }

  for (const id of BATCH2_TARGET_IDS) {
    const card = RICH_CARD_BY_ID[id]
    assert.equal(typeof card.formula, 'string', id + ' 应命中 batch2-cards.js 的字符串 formula schema')
    assert.equal(typeof card.coreCase?.slice, 'string', id + ' 应命中 batch2-cards.js 的 coreCase.slice')
    assert.ok(card.transferPractice && typeof card.transferPractice === 'object', id + ' 应命中 batch2 transferPractice')
  }

  for (const id of BATCH3_TARGET_IDS) {
    const card = RICH_CARD_BY_ID[id]
    assert.ok(card.formula === null || typeof card.formula === 'object', id + ' 应命中 batch3-cards.js 的 formula schema')
    assert.equal(typeof card.coreCase?.setup, 'string', id + ' 应命中 batch3-cards.js 的 coreCase.setup')
    assert.ok(card.practice && typeof card.practice === 'object', id + ' 应命中 batch3 practice')
  }
})

// ── 1. variance（batch2） ───────────────────────────────────────────────────

test('oracle[variance]: 总体/样本方差标准差、含端点 IQR 与分钟转秒缩放', () => {
  const card = RICH_CARD_BY_ID.variance
  const scenario = card.coreCase.scenario
  const slice = card.coreCase.slice
  const takeaway = card.coreCase.takeaway
  const tpScenario = card.transferPractice.scenario
  const tpReasoning = card.transferPractice.reasoning

  const teamA = [6, 6, 6, 6, 6]
  const teamB = [3, 5, 6, 7, 9]
  const teamBWide = [2, 5, 6, 7, 10]

  // 确认场景数组确在文本中出现（仅匹配数字列表，不锁死其他备注措辞）
  assert.match(scenario, /\[6,\s*6,\s*6,\s*6,\s*6\]/)
  assert.match(scenario, /\[3,\s*5,\s*6,\s*7,\s*9\]/)
  assert.match(scenario, /\[2,\s*5,\s*6,\s*7,\s*10\]/)

  // 均值全等于 6
  assertClose(mean(teamA), 6, 1e-12, '甲队均值')
  assertClose(mean(teamB), 6, 1e-12, '乙队均值')
  assertClose(mean(teamBWide), 6, 1e-12, '拉大对照均值')

  const claimedA = extractNumber(scenario, /σ\s*=\s*([0-9.]+)/, 'variance.甲队 σ')
  const claimedBPopSd = extractNumber(slice, /默认乙队总体标准差\s*σ\s*=\s*([0-9.]+)/, 'variance.乙队 σ')
  const claimedBPopVar = extractNumber(slice, /默认乙队总体标准差[^；]*?方差\s*([0-9.]+)/, 'variance.乙队方差')
  const claimedWidePopSd = extractNumber(slice, /拉大两端后\s*σ\s*升至\s*([0-9.]+)/, 'variance.拉大 σ')
  const claimedWidePopVar = extractNumber(slice, /拉大两端后[^。]*?方差\s*([0-9.]+)/, 'variance.拉大方差')

  assertClose(claimedA, sdPop(teamA), 1e-9, '甲队总体标准差')
  assertClose(claimedBPopSd, sdPop(teamB), 0.005, '乙队总体标准差')
  assertClose(claimedBPopVar, variancePop(teamB), 0.005, '乙队总体方差')
  assertClose(claimedWidePopSd, sdPop(teamBWide), 0.005, '拉大对照总体标准差')
  assertClose(claimedWidePopVar, variancePop(teamBWide), 0.005, '拉大对照总体方差')

  // 单位换算：分钟 -> 秒
  const sdFactor = extractNumber(takeaway, /标准差\s*×\s*([0-9]+)/, 'variance.标准差换算倍数')
  const varFactor = extractNumber(takeaway, /方差\s*×\s*([0-9]+)/, 'variance.方差换算倍数')
  const teamBSec = teamB.map((v) => v * 60)
  assertClose(sdPop(teamBSec) / sdPop(teamB), sdFactor, 1e-9, '标准差换秒比例')
  assertClose(variancePop(teamBSec) / variancePop(teamB), varFactor, 1e-9, '方差换秒比例')

  // transferPractice: [2,3,3,4,4,32]（注意不锁死任何新增备注措辞，只验数值）
  const pkgs = [2, 3, 3, 4, 4, 32]
  assert.match(tpScenario, /\[2,\s*3,\s*3,\s*4,\s*4,\s*32\]/)
  const claimedQ1 = extractNumber(tpReasoning, /Q1\s*=\s*([0-9.]+)/, 'variance.Q1')
  const claimedQ3 = extractNumber(tpReasoning, /Q3\s*=\s*([0-9.]+)/, 'variance.Q3')
  const claimedIqr = extractNumber(tpReasoning, /IQR\s*=\s*([0-9.]+)/, 'variance.IQR')
  const claimedSampleSd = extractNumber(tpReasoning, /s\s*≈\s*([0-9.]+)/, 'variance.样本 s')
  const claimedTpScale = extractNumber(tpReasoning, /换秒均\s*×\s*([0-9]+)/, 'variance.tp 换秒倍数')

  assertClose(claimedQ1, quantileLinear(pkgs, 0.25), 1e-9, 'pkgs Q1 (含端点)')
  assertClose(claimedQ3, quantileLinear(pkgs, 0.75), 1e-9, 'pkgs Q3 (含端点)')
  assertClose(claimedIqr, iqrLinear(pkgs), 1e-9, 'pkgs IQR (含端点)')
  assertClose(claimedSampleSd, sdSample(pkgs), 0.005, 'pkgs 样本标准差 s')
  assertClose(iqrLinear(pkgs.map((v) => v * 60)) / iqrLinear(pkgs), claimedTpScale, 1e-9, 'IQR 换秒比例')
  assertClose(sdSample(pkgs.map((v) => v * 60)) / sdSample(pkgs), claimedTpScale, 1e-9, 's 换秒比例')
  // 反证为何必须注明含端点法：不含端点 Type 6 得到的 IQR 远大于 1
  const exclusiveIqr = quantileExclusive(pkgs, 0.75) - quantileExclusive(pkgs, 0.25)
  assert.ok(exclusiveIqr > 5, 'Type 6 不含端点法会对该 6 点样本给出显著不同的 IQR')
})

// ── 2. contingency（batch2） ────────────────────────────────────────────────

test('oracle[contingency]: 条件比例、全概率分层加权恒等式与辛普森悖论反转', () => {
  const card = RICH_CARD_BY_ID.contingency
  const scenario = card.coreCase.scenario
  const slice = card.coreCase.slice
  const tpScenario = card.transferPractice.scenario
  const tpReasoning = card.transferPractice.reasoning

  // coreCase: 两诊所治愈率
  const clinicA = { severe: [70, 100], mild: [19, 20] }
  const clinicB = { severe: [12, 20], mild: [90, 100] }

  const aSevPct = extractNumber(scenario, /甲重症\s*70\/100\s*\(\s*([0-9.]+)%/, '甲重症%')
  const aMildPct = extractNumber(scenario, /轻症\s*19\/20\s*\(\s*([0-9.]+)%/, '甲轻症%')
  const aTotPct = extractNumber(scenario, /甲重症[^；]*?总计\s*([0-9.]+)%/, '甲总计%')
  const bSevPct = extractNumber(scenario, /乙重症\s*12\/20\s*\(\s*([0-9.]+)%/, '乙重症%')
  const bMildPct = extractNumber(scenario, /乙重症[^；]*?轻症\s*90\/100\s*\(\s*([0-9.]+)%/, '乙轻症%')
  const bTotPct = extractNumber(scenario, /乙重症[^。]*?总计\s*([0-9.]+)%/, '乙总计%')
  const gapTot = extractNumber(slice, /落后乙\s*([0-9.]+)\s*百分点/, '汇总落后百分点')

  const calcRate = ([hit, n]) => (hit / n) * 100
  const calcPool = (c) => ((c.severe[0] + c.mild[0]) / (c.severe[1] + c.mild[1])) * 100
  const calcWeighted = (c) => {
    const tot = c.severe[1] + c.mild[1]
    return (
      (c.severe[0] / c.severe[1]) * (c.severe[1] / tot) +
      (c.mild[0] / c.mild[1]) * (c.mild[1] / tot)
    ) * 100
  }

  assertClose(aSevPct, calcRate(clinicA.severe), 0.05, '甲重症治愈率')
  assertClose(aMildPct, calcRate(clinicA.mild), 0.05, '甲轻症治愈率')
  assertClose(bSevPct, calcRate(clinicB.severe), 0.05, '乙重症治愈率')
  assertClose(bMildPct, calcRate(clinicB.mild), 0.05, '乙轻症治愈率')
  assertClose(aTotPct, calcPool(clinicA), 0.05, '甲汇总治愈率')
  assertClose(bTotPct, calcPool(clinicB), 0.05, '乙汇总治愈率')
  // 全概率恒等式
  assertClose(calcWeighted(clinicA), calcPool(clinicA), 1e-12, '甲全概率公式')
  assertClose(calcWeighted(clinicB), calcPool(clinicB), 1e-12, '乙全概率公式')
  // 层内甲均高于乙（分别 10 与 5 百分点），汇总乙反高 10.8 百分点
  assertClose(calcRate(clinicA.severe) - calcRate(clinicB.severe), 10, 1e-9, '重症层差')
  assertClose(calcRate(clinicA.mild) - calcRate(clinicB.mild), 5, 1e-9, '轻症层差')
  assertClose(gapTot, calcPool(clinicB) - calcPool(clinicA), 0.05, '汇总反转差')
  assert.ok(calcPool(clinicA) < calcPool(clinicB), '应发生辛普森悖论反转')

  // transferPractice: 系统 A / B 完课率
  assert.match(tpScenario, /100\/200/)
  assert.match(tpScenario, /40\/50/)
  assert.match(tpScenario, /18\/40/)
  assert.match(tpScenario, /150\/200/)
  const sysA = { zero: [100, 200], prior: [40, 50] }
  const sysB = { zero: [18, 40], prior: [150, 200] }
  const sysAPct = extractNumber(tpReasoning, /A\s*([0-9.]+)%/, '系统A总完课率')
  const sysBPct = extractNumber(tpReasoning, /B\s*([0-9.]+)%/, '系统B总完课率')
  const layerDiff = extractNumber(tpReasoning, /均高\s*([0-9.]+)\s*百分点/, '分层高出百分点')

  const poolA = ((sysA.zero[0] + sysA.prior[0]) / (sysA.zero[1] + sysA.prior[1])) * 100
  const poolB = ((sysB.zero[0] + sysB.prior[0]) / (sysB.zero[1] + sysB.prior[1])) * 100
  assertClose(sysAPct, poolA, 0.05, '系统 A 汇总完课率')
  assertClose(sysBPct, poolB, 0.05, '系统 B 汇总完课率')
  assertClose(calcRate(sysA.zero) - calcRate(sysB.zero), layerDiff, 1e-9, '零基础层差')
  assertClose(calcRate(sysA.prior) - calcRate(sysB.prior), layerDiff, 1e-9, '有基础层差')
  assert.ok(poolA < poolB, 'transferPractice 应发生辛普森悖论反转')
})

// ── 3. correlation（batch2） ────────────────────────────────────────────────

test('oracle[correlation]: Anscombe、17 点对照、右半支抛物线与离群敏感度', () => {
  const card = RICH_CARD_BY_ID.correlation

  // Anscombe (1973) 四重奏经典 11 点验证 r ≈ 0.816
  const anscombeSets = [
    [
      [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5],
      [8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68],
    ],
    [
      [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5],
      [9.14, 8.14, 8.74, 8.77, 9.26, 8.10, 6.13, 3.10, 9.13, 7.26, 4.74],
    ],
    [
      [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5],
      [7.46, 6.77, 12.74, 7.11, 7.81, 8.84, 6.08, 5.39, 8.15, 6.42, 5.73],
    ],
    [
      [8, 8, 8, 8, 8, 8, 8, 19, 8, 8, 8],
      [6.58, 5.76, 7.71, 8.84, 8.47, 7.04, 5.25, 12.50, 5.56, 7.91, 6.89],
    ],
  ]
  const claimedAnscombe = extractNumber(card.origin.summary, /r\s*≈\s*([0-9.]+)/, 'Anscombe r')
  for (let i = 0; i < anscombeSets.length; i += 1) {
    assertClose(pearsonR(anscombeSets[i][0], anscombeSets[i][1]), claimedAnscombe, 0.001, 'Anscombe 组 ' + (i + 1))
  }

  // coreCase: 17 点 x ∈ [-4, 4]，步长 0.5
  const xs = Array.from({ length: 17 }, (_, i) => -4 + 0.5 * i)
  const slice = card.coreCase.slice
  const linR = extractNumber(slice, /线性组\s*r\s*=\s*([0-9.]+)/, '线性 r')
  const linRho = extractNumber(slice, /线性组\s*r\s*=\s*[0-9.]+,\s*ρ\s*=\s*([0-9.]+)/, '线性 ρ')
  const cubR = extractNumber(slice, /单调弯曲组\s*r\s*≈\s*([0-9.]+)/, '弯曲 r')
  const cubRho = extractNumber(slice, /单调弯曲组\s*r\s*≈\s*[0-9.]+,\s*ρ\s*=\s*([0-9.]+)/, '弯曲 ρ')
  const uR = extractNumber(slice, /U 形组[^。]*?r\s*=\s*([0-9.]+)/, 'U形 r')
  const uRho = extractNumber(slice, /U 形组[^。]*?ρ\s*=\s*([0-9.]+)/, 'U形 ρ')

  assertClose(pearsonR(xs, xs.map((x) => 2 * x)), linR, 1e-12, 'y=2x Pearson')
  assertClose(spearmanRho(xs, xs.map((x) => 2 * x)), linRho, 1e-12, 'y=2x Spearman')
  assertClose(pearsonR(xs, xs.map((x) => (x ** 3) / 8)), cubR, 0.001, 'y=x^3/8 Pearson')
  assertClose(spearmanRho(xs, xs.map((x) => (x ** 3) / 8)), cubRho, 1e-12, 'y=x^3/8 Spearman')
  assertClose(pearsonR(xs, xs.map((x) => x ** 2 - 8)), uR, 1e-12, 'y=x^2-8 Pearson')
  assertClose(spearmanRho(xs, xs.map((x) => x ** 2 - 8)), uRho, 1e-12, 'y=x^2-8 Spearman')
  assert.ok(Number.isNaN(pearsonR(xs, xs.map(() => 3))), '水平线 Pearson 须无定义')
  assert.ok(Number.isNaN(spearmanRho(xs, xs.map(() => 3))), '水平线 Spearman 须无定义')

  // transferPractice: 右半支 x ∈ [0, 4]（9 点）及右端点误录 80
  const xr = Array.from({ length: 9 }, (_, i) => 0.5 * i)
  const yr = xr.map((x) => x ** 2 - 8)
  const yrOutlier = [...yr]
  yrOutlier[yrOutlier.length - 1] = 80
  const tpReasoning = card.transferPractice.reasoning

  const rightRho = extractNumber(tpReasoning, /ρ\s*=\s*([0-9.]+)/, '右半支 ρ')
  const rightR = extractNumber(tpReasoning, /r\s*≈\s*([0-9.]+)/, '右半支 r')
  const outlierR = extractNumber(tpReasoning, /骤降至约\s*([0-9.]+)/, '误录 80 后 r')
  const outlierRho = extractNumber(tpReasoning, /ρ\s*仍为\s*([0-9.]+)/, '误录 80 后 ρ')

  assertClose(spearmanRho(xr, yr), rightRho, 1e-12, '右半支 Spearman')
  assertClose(pearsonR(xr, yr), rightR, 0.001, '右半支 Pearson')
  assertClose(pearsonR(xr, yrOutlier), outlierR, 0.001, '误录 80 后 Pearson')
  assertClose(spearmanRho(xr, yrOutlier), outlierRho, 1e-12, '误录 80 后 Spearman')

  // pitfalls: n=10000, r=0.03 -> 显著性 t 统计量与 p < 0.05
  const n = 10000
  const rSmall = 0.03
  const tStat = rSmall * Math.sqrt((n - 2) / (1 - rSmall * rSmall))
  assert.ok(normalTwoSidedP(tStat) < 0.01, 'n=10000, r=0.03 应极显著 (p < 0.01)')

  // 离群点拉升反例：20 个近似零相关点 + 1 个右上角极端点
  const bx = [-2, -1, 0, 1, 2, -2, -1, 0, 1, 2, -2, -1, 0, 1, 2, -2, -1, 0, 1, 2]
  const by = [-2, -2, -2, -2, -2, -1, -1, -1, -1, -1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2]
  assertClose(pearsonR(bx, by), 0, 1e-12, '基线网格应零相关')
  assert.ok(pearsonR([...bx, 20], [...by, 20]) > 0.8, '单点极端离群可将 r 拉升超 0.8')
  assert.ok(Math.abs(spearmanRho([...bx, 20], [...by, 20])) < 0.25, 'Spearman 对单点离群应明显稳健')
})

// ── 4. poisson（batch2） ────────────────────────────────────────────────────

test('oracle[poisson]: PMF、尾概率、期望间隔与过离散方差均值比', () => {
  const card = RICH_CARD_BY_ID.poisson
  const slice = card.coreCase.slice
  const tpReasoning = card.transferPractice.reasoning
  const tpFail = card.transferPractice.failureCase

  // λ = 4 归一化与均值/方差恒等式
  let mass = 0
  let ev = 0
  let ex2 = 0
  for (let k = 0; k <= 40; k += 1) {
    const p = poissonPmf(k, 4)
    mass += p
    ev += k * p
    ex2 += k * k * p
  }
  assertClose(mass, 1, 1e-12, 'Poisson(4) 概率和为 1')
  assertClose(ev, 4, 1e-12, 'Poisson(4) 期望为 4')
  assertClose(ex2 - ev * ev, 4, 1e-12, 'Poisson(4) 方差为 4')

  const claimedP0Pct = extractNumber(slice, /e⁻⁴\s*≈\s*([0-9.]+)%/, 'P(N=0)')
  const claimedPge8Pct = extractNumber(slice, /8\s*通及以上电话的概率约\s*([0-9.]+)%/, 'P(N>=8)')
  const claimedGapMin = extractNumber(slice, /平均间隔为\s*([0-9.]+)\s*分钟/, '平均间隔分钟')

  assertClose(poissonPmf(0, 4) * 100, claimedP0Pct, 0.01, 'Poisson(4) P(N=0)')
  assertClose(poissonTailGe(8, 4) * 100, claimedPge8Pct, 0.01, 'Poisson(4) P(N>=8)')
  assertClose(60 / 4, claimedGapMin, 1e-9, '指数等待平均间隔 1/μ')

  // 指数无记忆性: P(T > s + t | T > s) = P(T > t)
  const mu = 4 / 60 // 每分钟到达率
  const s = 10
  const t = 15
  assertClose(Math.exp(-mu * (s + t)) / Math.exp(-mu * s), Math.exp(-mu * t), 1e-12, '指数无记忆性')

  // transferPractice: 均值 2.4、方差 6.8，以及硬套 λ=2.4 计算 P(N>=6)
  const claimedRatio = extractNumber(tpReasoning, /方差\/均值\s*≈\s*([0-9.]+)/, '方差/均值比')
  const claimedPge6Pct = extractNumber(tpFail, /P\(N\s*≥\s*6\)\s*≈\s*([0-9.]+)%/, 'P(N>=6)')
  assertClose(6.8 / 2.4, claimedRatio, 0.005, '打印店过离散比')
  assertClose(poissonTailGe(6, 2.4) * 100, claimedPge6Pct, 0.05, 'Poisson(2.4) P(N>=6)')

  // 历史案例规模核对: 10 个骑兵团 × 20 年 = 200 团·年
  assert.match(card.origin.summary, /10\s*个骑兵团连续\s*20\s*年（共\s*200\s*个团·年）/)
  assert.equal(10 * 20, 200)
})

// ── 5. clt（batch2） ────────────────────────────────────────────────────────

test('oracle[clt]: 标准误 σ/√n、95% 正态近似区间与 4 倍样本量缩半律', () => {
  const card = RICH_CARD_BY_ID.clt
  const slice = card.coreCase.slice
  const tpScenario = card.transferPractice.scenario
  const tpFail = card.transferPractice.failureCase

  const mu = 30
  const sigma = 12
  const n = 40
  const se = sigma / Math.sqrt(n)
  const z95 = 1.959963984540054

  const claimedSe = extractNumber(slice, /12\/√40\s*≈\s*([0-9.]+)/, 'CLT coreCase SE')
  const intervalMatch = slice.match(/\[\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\]/)
  assert.ok(intervalMatch, '未匹配到 CLT 95% 区间')
  const claimedLo = Number(intervalMatch[1])
  const claimedHi = Number(intervalMatch[2])

  assertClose(se, claimedSe, 0.005, 'CLT SE = 12/√40')
  assertClose(mu - z95 * se, claimedLo, 0.05, 'CLT 95% 下界')
  assertClose(mu + z95 * se, claimedHi, 0.05, 'CLT 95% 上界')

  // transferPractice: μ=120, σ=60, n=36 -> SE=10，120 ± 20
  const claimedTpSe = extractNumber(tpScenario, /60\/√36\s*=\s*([0-9.]+)/, 'CLT tp SE')
  assertClose(60 / Math.sqrt(36), claimedTpSe, 1e-12, 'CLT 并发请求 SE')
  const pmMatch = tpFail.match(/([0-9.]+)\s*±\s*([0-9.]+)\s*ms/)
  assert.ok(pmMatch, '未匹配到 120 ± 20 ms 阈值')
  assertClose(Number(pmMatch[1]), 120, 1e-12, '阈值中心')
  assertClose(Number(pmMatch[2]), 2 * claimedTpSe, 1e-12, '阈值半宽约 2·SE')

  // 精度提高一倍 -> 样本量 4 倍
  assertClose((sigma / Math.sqrt(4 * n)) / se, 0.5, 1e-12, '样本量×4 使标准误减半')
})

// ── 6. median（batch3） ─────────────────────────────────────────────────────

test('oracle[median]: 极端值拉动、总预算低估额、添人重算与最小 L1 偏差', () => {
  const card = RICH_CARD_BY_ID.median
  const setup = card.coreCase.setup
  const failure = card.coreCase.failureCase
  const takeaway = card.coreCase.takeaway

  const base = [3000, 4000, 5000, 6000, 7000]
  const skewed = [3000, 4000, 5000, 6000, 100000]
  const six = [3000, 4000, 5000, 6000, 8000, 100000]

  assert.match(setup, /\[3000,\s*4000,\s*5000,\s*6000,\s*7000\]/)
  assert.match(setup, /\[3000,\s*4000,\s*5000,\s*6000,\s*100000\]/)

  const claimedBaseCenter = extractNumber(setup, /均值与中位数同为\s*([0-9.]+)\s*元/, '基线中心')
  const claimedSkewedMean = extractNumber(failure, /均值\s*([0-9.]+)\s*元/, '飙升后均值')
  const claimedUnderest = extractNumber(failure, /低估\s*([0-9.]+)\s*元/, '总支出低估')
  const claimedSkewedMed = extractNumber(takeaway, /稳守\s*([0-9.]+)\s*元/, '飙升后中位数')
  const claimedSixMed = extractNumber(takeaway, /第六位\s*8000\s*元成员时为\s*([0-9.]+)\s*元/, '6人中位数')

  assertClose(mean(base), claimedBaseCenter, 1e-12, '基线均值')
  assertClose(median(base), claimedBaseCenter, 1e-12, '基线中位数')
  assertClose(mean(skewed), claimedSkewedMean, 1e-12, '飙升后均值')
  assertClose(median(skewed), claimedSkewedMed, 1e-12, '飙升后中位数')
  assertClose(median(six), claimedSixMed, 1e-12, '6 人中位数')

  const actualTotal = skewed.reduce((s, v) => s + v, 0)
  const medBudget = skewed.length * median(skewed)
  assertClose(actualTotal - medBudget, claimedUnderest, 1e-12, '用中位数估总支出低估额')

  // L1 最小化不变量: Σ |x_i - median| <= Σ |x_i - c|
  const l1Loss = (arr, c) => arr.reduce((s, x) => s + Math.abs(x - c), 0)
  const medVal = median(skewed)
  assert.ok(l1Loss(skewed, medVal) <= l1Loss(skewed, mean(skewed)), '中位数 L1 损失应不大于均值')
  assert.ok(l1Loss(skewed, medVal) < l1Loss(skewed, medVal - 1), '中位数向左微扰应增大 L1 损失')
  assert.ok(l1Loss(skewed, medVal) < l1Loss(skewed, medVal + 1), '中位数向右微扰应增大 L1 损失')

  // 崩溃点与不可加性反例
  assert.equal(median([3000, 4000, 5000, 1e9, 1e9]), 5000, '2/5=40% < 50% 极值不会拉爆中位数')
  const g1 = [1, 2, 3] // med = 2
  const g2 = [10, 10, 10, 10, 10, 10, 10] // med = 10
  const weightedAvgMed = (g1.length * median(g1) + g2.length * median(g2)) / (g1.length + g2.length)
  assert.notEqual(weightedAvgMed, median([...g1, ...g2]), '子群中位数加权平均一般不等于总体中位数')
})

// ── 7. expectation（batch3） ────────────────────────────────────────────────

test('oracle[expectation]: 期望线性性与含协方差项的方差合成公式', () => {
  const card = RICH_CARD_BY_ID.expectation
  const setup = card.coreCase.setup
  const failure = card.coreCase.failureCase
  const reasoning = card.practice.reasoning

  const varSum = (vx, vy, cov, a = 1, b = 1) => a * a * vx + b * b * vy + 2 * a * b * cov

  // coreCase: E=20, sd=6 (Var=36), ρ=0.8
  const claimedTotalE = extractNumber(setup, /总期望恒为\s*20\s*\+\s*20\s*=\s*([0-9.]+)/, '总期望')
  const claimedIndVar = extractNumber(failure, /总方差\s*36\s*\+\s*36\s*=\s*([0-9.]+)/, '独立总方差')
  const claimedIndSd = extractNumber(failure, /标准差\s*([0-9.]+)\s*人）/, '独立总标准差')
  const claimedCov = extractNumber(failure, /Cov\s*=\s*0\.8×6×6\s*=\s*([0-9.]+)/, '协方差')
  const claimedCorrVar = extractNumber(failure, /真实总方差达\s*72\s*\+\s*2×28\.8\s*=\s*([0-9.]+)/, '相关总方差')
  const claimedCorrSd = extractNumber(failure, /129\.6（标准差\s*([0-9.]+)\s*人）/, '相关总标准差')

  assertClose(20 + 20, claimedTotalE, 1e-12, 'E[X+Y]')
  assertClose(varSum(36, 36, 0), claimedIndVar, 1e-12, '独立 Var(X+Y)')
  assertClose(Math.sqrt(varSum(36, 36, 0)), claimedIndSd, 0.005, '独立 sd(X+Y)')
  const cov1 = 0.8 * 6 * 6
  assertClose(cov1, claimedCov, 1e-12, 'Cov(X,Y)')
  assertClose(varSum(36, 36, cov1), claimedCorrVar, 1e-12, '相关 Var(X+Y)')
  assertClose(Math.sqrt(varSum(36, 36, cov1)), claimedCorrSd, 0.005, '相关 sd(X+Y)')

  // practice: sd=10 (Var=100), ρ=-0.5
  const claimedAltIndSd = extractNumber(reasoning, /独立时总方差\s*=\s*100\s*\+\s*100\s*=\s*200（标准差\s*≈\s*([0-9.]+)/, '替代品独立 sd')
  const claimedAltCov = extractSignedNumber(reasoning, /Cov\s*=\s*([+−-]?[0-9.]+)/, '替代品 Cov')
  const claimedAltVar = extractNumber(reasoning, /总方差\s*=\s*100\s*\+\s*100\s*\+\s*2×\([−-][0-9.]+\)\s*=\s*([0-9.]+)/, '替代品 Var')
  const claimedAltSd = extractNumber(reasoning, /=\s*100（标准差\s*=\s*([0-9.]+)\s*件）/, '替代品 sd')
  assertClose(claimedAltCov, -0.5 * 10 * 10, 1e-12, 'ρ=-0.5 协方差')
  assertClose(Math.sqrt(varSum(100, 100, 0)), claimedAltIndSd, 0.005, '替代品独立 sd')
  assertClose(varSum(100, 100, -50), claimedAltVar, 1e-12, '替代品相关 Var')
  assertClose(Math.sqrt(varSum(100, 100, -50)), claimedAltSd, 1e-12, '替代品相关 sd')

  // 离散联合分布验证一般线性公式与 Cov=0 不蕴含独立
  const xs = [-1, 0, 1]
  const ys = xs.map((x) => x * x) // Y = X^2, 强非线性依赖
  const ex = mean(xs)
  const ey = mean(ys)
  const covXY = mean(xs.map((x, i) => (x - ex) * (ys[i] - ey)))
  assertClose(covXY, 0, 1e-12, 'Y=X^2 对称 X 时 Cov=0')
  // 检查 E[1/X] != 1/E[X]（正变量 X ∈ {1, 4}）
  const px = [1, 4]
  assert.ok(Math.abs(mean(px.map((x) => 1 / x)) - 1 / mean(px)) > 0.2, 'E[1/X] 一般不等于 1/E[X]')
  // 检查 aX + bY 精确方差分解
  const a = 3
  const b = -2
  const zx = [1, 2, 4, 5]
  const zy = [2, 1, 5, 3]
  const ezx = mean(zx)
  const ezy = mean(zy)
  const vzx = variancePop(zx)
  const vzy = variancePop(zy)
  const cz = mean(zx.map((x, i) => (x - ezx) * (zy[i] - ezy)))
  const comb = zx.map((x, i) => a * x + b * zy[i])
  assertClose(mean(comb), a * ezx + b * ezy, 1e-12, 'E[aX+bY] 线性')
  assertClose(variancePop(comb), varSum(vzx, vzy, cz, a, b), 1e-12, 'Var(aX+bY) 精确展开')
})

// ── 8. convergence（batch3） ────────────────────────────────────────────────

test('oracle[convergence]: 蒙特卡洛标准误 O(N^-1/2) 衰减规律与样本量反推', () => {
  const card = RICH_CARD_BY_ID.convergence
  const setup = card.coreCase.setup
  const title = card.coreCase.title
  const takeaway = card.coreCase.takeaway
  const reasoning = card.practice.reasoning

  const sigma = 200
  const se100 = extractNumber(setup, /200\/√100\s*=\s*([0-9.]+)/, 'N=100 SE')
  const se200 = extractNumber(setup, /200\/√200\s*≈\s*([0-9.]+)/, 'N=200 SE')
  const dropPct = extractNumber(title, /缩小了约\s*([0-9.]+)%/, '翻倍误差缩减%')
  const se400 = extractNumber(takeaway, /N\s*=\s*400\s*时\s*SE\s*=\s*([0-9.]+)/, 'N=400 SE')

  assertClose(sigma / Math.sqrt(100), se100, 1e-12, 'N=100 SE')
  assertClose(sigma / Math.sqrt(200), se200, 0.005, 'N=200 SE')
  assertClose((1 - se200 / se100) * 100, dropPct, 0.5, '次数翻倍误差缩减比例')
  assertClose((1 - 1 / Math.SQRT2) * 100, dropPct, 0.5, '精确 1 - 1/√2 缩减比例')
  assertClose(sigma / Math.sqrt(400), se400, 1e-12, 'N=400 SE 减半')

  // origin: 多获得一位小数精度 -> 计算量 ×100
  assert.match(card.origin.body, /多获得一位小数精度，计算量必须乘以\s*100/)
  assertClose(10 ** 2, 100, 1e-12, '精度提升 10 倍需 100 倍样本')

  // practice: N=1000, SE=60 -> 压至 15 需 N=16000
  const mult = extractNumber(reasoning, /扩大为\s*4²\s*=\s*([0-9]+)\s*倍/, '样本量倍数')
  const targetN = extractNumber(reasoning, /至少\s*N\s*=\s*([0-9]+)\s*次/, '目标模拟次数')
  const k = 60 / 15
  assertClose(k * k, mult, 1e-12, 'SE 缩 4 倍需 16 倍样本')
  assertClose(1000 * k * k, targetN, 1e-12, '目标次数 N=16000')
})

// ── 9. residual-basics（batch3） ────────────────────────────────────────────

test('oracle[residual-basics]: 残差符号约定与含/无截距 OLS 残差和不变量', () => {
  const card = RICH_CARD_BY_ID['residual-basics']
  const setup = card.coreCase.setup

  const eA = extractNumber(setup, /甲拟合\s*70\s*分、实际\s*76\s*分，残差\s*\+([0-9.]+)/, '学生甲残差')
  const eBText = setup.match(/乙拟合\s*82\s*分、实际\s*77\s*分，残差\s*([−-][0-9.]+)/)
  assert.ok(eBText, '未匹配到学生乙残差')
  const eB = Number(eBText[1].replace('−', '-'))

  assertClose(76 - 70, eA, 1e-12, '学生甲 e = y - ŷ = +6')
  assertClose(77 - 82, eB, 1e-12, '学生乙 e = y - ŷ = -5')

  // 含截距 OLS 在强倒 U 弯曲数据上残差和仍严格归零（印证 avoidWhen）
  const xs = [-3, -2, -1, 0, 1, 2, 3]
  const ysQuad = xs.map((x) => 10 - x * x) // 倒 U 形
  const olsInt = fitOls(xs.map((x) => [1, x]), ysQuad)
  const sumRes = olsInt.residuals.reduce((s, e) => s + e, 0)
  assertClose(sumRes, 0, 1e-10, '含截距 OLS 残差和恒为 0')
  assertClose(olsInt.sse, olsInt.residuals.reduce((s, e) => s + e * e, 0), 1e-12, 'SSE 等于残差平方和')
  // 中段为正、两端为负
  assert.ok(olsInt.residuals[3] > 0 && olsInt.residuals[0] < 0 && olsInt.residuals[6] < 0, '倒 U 残差应呈中正端负')

  // 无截距 OLS 不保证残差和为 0
  const olsNoInt = fitOls(xs.map((x) => [x]), xs.map((x) => 5 + 2 * x))
  const sumResNoInt = olsNoInt.residuals.reduce((s, e) => s + e, 0)
  assert.ok(Math.abs(sumResNoInt) > 10, '无截距 OLS 残差和不保证为 0')

  // practice: 连续 20 单残差均在 [+8, +15]，实际均高于预测 -> 系统低估
  assert.match(card.practice.reasoning, /系统低估/)
  const samplePos = Array.from({ length: 20 }, (_, i) => 8 + (7 * i) / 19)
  assert.ok(samplePos.every((e) => e >= 8 && e <= 15) && mean(samplePos) > 0)
})

// ── 10. interaction（batch3） ───────────────────────────────────────────────

test('oracle[interaction]: 分组边际斜率、平均斜率、对数变换与中心化共线性', () => {
  const card = RICH_CARD_BY_ID.interaction
  const setup = card.coreCase.setup
  const failure = card.coreCase.failureCase
  const reasoning = card.practice.reasoning

  // coreCase: ŷ = 50 + 2.0x + 8.0g + 1.5(x·g)
  const f1 = (x, g) => 50 + 2.0 * x + 8.0 * g + 1.5 * x * g
  const slopeG0 = extractNumber(setup, /零基础组每小时提升\s*([0-9.]+)\s*分/, 'g=0 斜率')
  const slopeG1 = extractNumber(setup, /有基础组每小时提升\s*([0-9.]+)\s*分/, 'g=1 斜率')
  const avgSlope = extractNumber(failure, /平均斜率\s*([0-9.]+)\s*分/, '平均斜率')

  // 用有限差分独立验算偏导 ∂ŷ/∂x
  assertClose(f1(5, 0) - f1(4, 0), slopeG0, 1e-12, 'g=0 边际斜率')
  assertClose(f1(5, 1) - f1(4, 1), slopeG1, 1e-12, 'g=1 边际斜率')
  assertClose((slopeG0 + slopeG1) / 2, avgSlope, 1e-12, '等权平均斜率')

  // practice: ŷ = 100 - 4·price + 20·is_vip + 2.5·(price·is_vip)
  const f2 = (p, v) => 100 - 4 * p + 20 * v + 2.5 * p * v
  const mVip0 = reasoning.match(/普通用户）时斜率为\s*([−-][0-9.]+)/)
  const mVip1 = reasoning.match(/VIP 用户）时斜率为\s*[−-][0-9.]+\s*\+\s*2\.5\s*=\s*([−-][0-9.]+)/)
  assert.ok(mVip0 && mVip1, '未匹配到 VIP/普通斜率')
  assertClose(f2(11, 0) - f2(10, 0), Number(mVip0[1].replace('−', '-')), 1e-12, '普通用户斜率')
  assertClose(f2(11, 1) - f2(10, 1), Number(mVip1[1].replace('−', '-')), 1e-12, 'VIP 用户斜率')

  // pitfalls: ln(y) = b0 + b1*x -> 乘数 exp(b1)，小 b1 时近似 100*b1%
  const bSmall = 0.02
  const bLarge = 0.5
  assertClose(Math.exp(bSmall) - 1, bSmall, 0.001, '小 β1 下 exp(β1)-1 ≈ β1')
  assert.ok(Math.abs((Math.exp(bLarge) - 1) - bLarge) > 0.1, '大 β1 下近似误差显著')

  // 中心化消除 x 与 x^2 共线性
  const rawX = Array.from({ length: 11 }, (_, i) => 100 + i)
  const mx = mean(rawX)
  const centX = rawX.map((x) => x - mx)
  assert.ok(Math.abs(pearsonR(rawX, rawX.map((x) => x * x))) > 0.999, '未中心化 x 与 x^2 高度共线')
  assertClose(pearsonR(centX, centX.map((x) => x * x)), 0, 1e-12, '对称中心化后 x 与 x^2 零相关')
})

// ── 11. count-regression（batch3） ──────────────────────────────────────────

test('oracle[count-regression]: 暴露量发生率、IRR exp(-0.35) 与负二项过离散公式', () => {
  const card = RICH_CARD_BY_ID['count-regression']
  const setup = card.coreCase.setup
  const reasoning = card.practice.reasoning
  const irrSymbol = card.formula.symbols.find((s) => s.sym === 'e^{\\beta_j}')

  // coreCase: 甲店 40/8 = 5.0 vs 乙店 64/16 = 4.0 单/小时
  const rateA = extractNumber(setup, /甲店\s*([0-9.]+)\s*单\/小时/, '甲店强度')
  const rateB = extractNumber(setup, /乙店\s*([0-9.]+)\s*单\/小时/, '乙店强度')
  assertClose(40 / 8, rateA, 1e-12, '甲店发生强度')
  assertClose(64 / 16, rateB, 1e-12, '乙店发生强度')
  // offset 模型中 ln(mu) = ln(E) + b0 + b1*I(乙) -> exp(b1) = rateB / rateA
  const b1 = Math.log(rateB / rateA)
  assertClose(8 * Math.exp(0 + Math.log(rateA)), 40, 1e-12, 'offset 模型还原甲店期望')
  assertClose(16 * Math.exp(b1 + Math.log(rateA)), 64, 1e-12, 'offset 模型还原乙店期望')

  // symbols: e^{β_j} = 1.20 -> 提高 20%
  assert.ok(irrSymbol, '缺少 e^{β_j} 符号定义')
  const symIrr = extractNumber(irrSymbol.scale, /=\s*([0-9.]+)/, 'symbol IRR')
  const symPct = extractNumber(irrSymbol.scale, /提高\s*([0-9.]+)%/, 'symbol 提高%')
  assertClose((symIrr - 1) * 100, symPct, 1e-9, 'IRR=1.20 对应提高 20%')

  // practice: β = -0.35 -> IRR = exp(-0.35) ≈ 0.705，下降 29.5%
  const claimedIrr = extractNumber(reasoning, /IRR\s*=\s*e\^\([−-]0\.35\)\s*≈\s*([0-9.]+)/, 'IRR exp(-0.35)')
  const claimedDropPct = extractNumber(reasoning, /下降\s*([0-9.]+)%/, '下降百分比')
  const trueIrr = Math.exp(-0.35)
  assertClose(trueIrr, claimedIrr, 0.001, 'exp(-0.35)')
  assertClose((1 - trueIrr) * 100, claimedDropPct, 0.1, '1 - exp(-0.35) 下降幅度')

  // 负二项方差约束: Var(Y) = μ + αμ^2
  const nbVar = (mu, alpha) => mu + alpha * mu * mu
  assertClose(nbVar(5, 0), 5, 1e-12, 'α=0 退化为泊松方差=均值')
  assert.ok(nbVar(5, 0.4) > 5, 'α>0 时严格过离散 (Var > μ)')
})

// ── 12. dictionary（batch3）：公式约束与结构不变量 ──────────────────────────

test('oracle[dictionary]: 无公式治理卡结构约束、一对多连接膨胀与主键唯一守恒', () => {
  const card = RICH_CARD_BY_ID.dictionary

  // 结构与公式约束
  assert.equal(card.formula, null, 'dictionary 应为 formula === null 的规范治理卡')
  assert.equal(card.hasLab, false)
  assert.ok(card.boundaries.compareWith.length >= 2)
  for (const cmp of card.boundaries.compareWith) {
    assert.ok(CARD_BY_ID.has(cmp.targetId), 'compareWith.targetId 无效: ' + cmp.targetId)
    assert.notEqual(cmp.targetId, 'dictionary', 'compareWith 不应自引用')
  }

  // coreCase: 100 单总额 50000 元，每单最多 2 张券，直接左连接虚增至 82000 元
  const setup = card.coreCase.setup
  const nOrders = extractNumber(setup, /订单表\s*([0-9]+)\s*单/, '订单数')
  const trueTotal = extractNumber(setup, /总额\s*([0-9]+)\s*元/, '真实总额')
  const inflatedTotal = extractNumber(setup, /虚增至\s*([0-9]+)\s*元/, '膨胀总额')
  assert.ok(trueTotal < inflatedTotal && inflatedTotal <= 2 * trueTotal, '最多 2 张券时膨胀额须落在 (50000, 100000]')

  // 构造可精确复现 50000 -> 82000 的订单/优惠券两表（64 单叠 2 张券，36 单 1 张券，单价 500 元）
  const orders = Array.from({ length: nOrders }, (_, i) => ({ order_id: i + 1, amount: 500 }))
  const coupons = []
  for (let i = 1; i <= nOrders; i += 1) {
    coupons.push({ order_id: i, coupon_code: 'C1' })
    if (i <= 64) coupons.push({ order_id: i, coupon_code: 'C2' })
  }
  assert.equal(uniqueKeyCount(orders, 'order_id'), orders.length, '主表 order_id 须唯一')
  assert.ok(uniqueKeyCount(coupons, 'order_id') < coupons.length, '明细表 order_id 存在重复')

  const badJoined = leftJoin(orders, coupons, 'order_id')
  const badSum = badJoined.reduce((s, r) => s + r.amount, 0)
  assert.equal(badSum, inflatedTotal, '未预聚合 1 对多左连接应精准复现 82000 元膨胀')
  assert.ok(uniqueKeyCount(badJoined, 'order_id') < badJoined.length, '膨胀表触发 n_unique < n_rows')

  // 先按主键聚合后再连接 -> 严格守恒
  const couponAggMap = new Map()
  for (const c of coupons) couponAggMap.set(c.order_id, (couponAggMap.get(c.order_id) || 0) + 1)
  const couponsAgg = [...couponAggMap.entries()].map(([order_id, coupon_cnt]) => ({ order_id, coupon_cnt }))
  const safeJoined = leftJoin(orders, couponsAgg, 'order_id')
  assert.equal(safeJoined.length, orders.length, '聚合后连接行数守恒')
  assert.equal(uniqueKeyCount(safeJoined, 'order_id'), safeJoined.length, '聚合后主键唯一守恒')
  assert.equal(safeJoined.reduce((s, r) => s + r.amount, 0), trueTotal, '聚合后总额守恒 50000 元')

  // practice: 选 6 门课者权重为选 3 门课者的 2 倍
  const scores = [
    ...Array.from({ length: 6 }, () => ({ student_id: 'S1', score: 90 })),
    ...Array.from({ length: 3 }, () => ({ student_id: 'S2', score: 60 })),
  ]
  const naiveAvg = mean(scores.map((r) => r.score))
  const perStudentAvg = [90, 60]
  assertClose(naiveAvg, (6 * 90 + 3 * 60) / 9, 1e-12, '未聚合合并按课程数 6:3 加权')
  assertClose(mean(perStudentAvg), 75, 1e-12, '预聚合后按学生等权均值')
  assert.notEqual(naiveAvg, mean(perStudentAvg), '选课数不等时直接合并必引入偏差')
})

// ── 13. factorial（batch3）：公式约束与结构不变量 ───────────────────────────

test('oracle[factorial]: KaTeX 公式约束、和为零可识别性、正交平方和守恒与组合数', () => {
  const card = RICH_CARD_BY_ID.factorial
  const expr = card.formula?.expr

  // 公式语法与符号结构约束
  assert.equal(typeof expr, 'string', 'factorial formula.expr 须为字符串')
  assert.doesNotThrow(
    () => katex.renderToString(expr, { displayMode: true, throwOnError: true }),
    'factorial formula.expr 必须通过 KaTeX 严格渲染',
  )
  for (const token of ['y_{ijk}', '\\mu', '\\alpha_i', '\\beta_j', '(\\alpha\\beta)_{ij}', 'b_k', '\\varepsilon_{ijk}']) {
    assert.ok(expr.includes(token), 'factorial 公式缺少关键项: ' + token)
  }
  assert.equal(card.hasLab, false)
  assert.ok(card.boundaries.compareWith.length >= 2)
  for (const cmp of card.boundaries.compareWith) {
    assert.ok(CARD_BY_ID.has(cmp.targetId), 'compareWith.targetId 无效: ' + cmp.targetId)
    assert.notEqual(cmp.targetId, 'factorial', 'compareWith 不应自引用')
  }

  // 和为零约束与无噪声合成参数精确反解（2×2 析因 × 2 区组）
  const mu0 = 100
  const a0 = [-10, 10]
  const b0 = [-6, 6]
  const ab0 = [
    [8, -8],
    [-8, 8],
  ]
  const blk0 = [-15, 15]
  const noiseless = Array.from({ length: 2 }, (_, i) =>
    Array.from({ length: 2 }, (_, j) =>
      Array.from({ length: 2 }, (_, k) => mu0 + a0[i] + b0[j] + ab0[i][j] + blk0[k]),
    ),
  )
  const dec0 = decomposeFactorial(noiseless)
  assertClose(dec0.grandMean, mu0, 1e-12, '还原总均值 μ')
  assertClose(dec0.alpha[0] + dec0.alpha[1], 0, 1e-12, 'Σ α_i = 0')
  assertClose(dec0.beta[0] + dec0.beta[1], 0, 1e-12, 'Σ β_j = 0')
  assertClose(dec0.block[0] + dec0.block[1], 0, 1e-12, 'Σ b_k = 0')
  assertClose(dec0.ab[0][0] + dec0.ab[1][0], 0, 1e-12, 'Σ_i (αβ)_ij = 0')
  assertClose(dec0.ab[0][0] + dec0.ab[0][1], 0, 1e-12, 'Σ_j (αβ)_ij = 0')
  assertClose(dec0.ab[0][0], ab0[0][0], 1e-12, '还原交互效应')
  assertClose(dec0.block[1], blk0[1], 1e-12, '还原区组效应')
  assertClose(dec0.sse, 0, 1e-12, '无噪声时 SSE = 0')

  // 带误差时 SST = SSA + SSB + SSAB + SSBlock + SSE 正交守恒
  const noisy = noiseless.map((plane, i) =>
    plane.map((row, j) => row.map((v, k) => v + ((i + j + k) % 2 === 0 ? 1.5 : -1.5))),
  )
  const decN = decomposeFactorial(noisy)
  assertClose(
    decN.ssa + decN.ssb + decN.ssab + decN.ssBlock + decN.sse,
    decN.sst,
    1e-10,
    '平衡区组析因 ANOVA 平方和分解守恒',
  )
  assert.ok(decN.sse > 0, '含误差时 SSE 应大于 0')

  // coreCase: 工作日 +120 与周末 -40 反转抵消
  const wdDelta = extractNumber(card.coreCase.setup, /工作日新菜单日销增\s*([0-9]+)\s*份/, '工作日增量')
  const weDelta = extractNumber(card.coreCase.setup, /周末反而降\s*([0-9]+)\s*份/, '周末降幅')
  assert.ok(wdDelta > 0 && -weDelta < 0, '存在正负相反的定性交互')
  assert.ok(Math.abs((wdDelta - weDelta) / 2) < wdDelta, '简单平均主效应明显掩盖了分时段差异')

  // avoidWhen: 2^k 指数增长；practice: 3×2 = 6 种组合 × 4 区组 = 24 次试验
  assert.match(card.boundaries.avoidWhen[0], /2\^k/)
  assert.equal(2 ** 10, 1024)
  const combos = extractNumber(card.practice.reasoning, /3×2\s*=\s*([0-9]+)\s*种/, '3×2 组合数')
  assert.equal(combos, 3 * 2, '3×2 处理组合数')
  assert.equal(4 * combos, 24, '4 个区组完整运行总数')
})
