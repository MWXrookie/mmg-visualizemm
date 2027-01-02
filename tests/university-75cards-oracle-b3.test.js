/**
 * 大学 75 卡独立数学对拍测试（批次 B3，13 张卡）
 *
 * 覆盖清单（统一从 ../web/src/university/cards-rich/index.js 的 RICH_CARD_BY_ID 读取）：
 * - 来自 batch2-cards.js (8): significance, power, multiplicity, paired, hypothesis-test, anova, backtest, svm
 * - 来自 batch3-cards.js (5): permutation, proportions, ranks, var, naive
 *
 * 所有数值对拍均采用零第三方依赖的独立纯 JS 精确算法：
 * - erfc / 正态 CDF / 反函数（Taylor 级数 + Laplace 连分数 + 二分求逆）
 * - logGamma（Lanczos）/ 正则不完全 Beta / 上不完全 Gamma（Lentz 连分数）
 * - 精确 t / F / χ² 尾部概率、双侧非中心 t 功效（χ 密度变元复合 Simpson 数值积分）
 * - BigInt 精确二项式系数（Fisher 超几何精确双侧 p、McNemar 二项精确双侧 p）
 * - 精确全枚举组合（置换检验 C(12,6)=924、秩和检验 C(10,5)=252）
 * - svm（间隔/hinge/RBF 核 PSD/缩放支配/高 γ 孤岛极限）与 naive（周期回绕索引因果/同余/边界不变量）
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { RICH_CARD_BY_ID } from '../web/src/university/cards-rich/index.js'

const TARGET_BATCH2_IDS = [
  'significance',
  'power',
  'multiplicity',
  'paired',
  'hypothesis-test',
  'anova',
  'backtest',
  'svm',
]
const TARGET_BATCH3_IDS = [
  'permutation',
  'proportions',
  'ranks',
  'var',
  'naive',
]
const ALL_13_IDS = [...TARGET_BATCH2_IDS, ...TARGET_BATCH3_IDS]

function collectAllText(node, out = []) {
  if (typeof node === 'string') {
    out.push(node)
    return out
  }
  if (Array.isArray(node)) {
    for (const item of node) collectAllText(item, out)
    return out
  }
  if (node && typeof node === 'object') {
    for (const val of Object.values(node)) collectAllText(val, out)
  }
  return out
}

function cardText(id) {
  const card = RICH_CARD_BY_ID[id]
  assert.ok(card, `RICH_CARD_BY_ID 缺少目标卡片: ${id}`)
  return collectAllText(card).join('\n')
}

function assertClose(actual, expected, tol, label) {
  assert.ok(Number.isFinite(actual) && Number.isFinite(expected), `${label}: 非有限值 actual=${actual}, expected=${expected}`)
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: actual=${actual}, expected=${expected}, diff=${Math.abs(actual - expected)} > tol=${tol}`,
  )
}

// ============================================================================
// 独立纯 JS 特殊函数与精确概率分布库
// ============================================================================

const SQRT_PI = Math.sqrt(Math.PI)

function erf(x) {
  if (x === 0) return 0
  const sign = x < 0 ? -1 : 1
  const ax = Math.abs(x)
  if (ax < 2.6) {
    // 精确 Maclaurin 级数: (2/sqrt(pi)) * sum_{n>=0} (-1)^n x^(2n+1) / (n! (2n+1))
    let term = ax
    let sum = term
    const x2 = ax * ax
    for (let n = 1; n < 120; n++) {
      term *= -x2 / n
      const add = term / (2 * n + 1)
      sum += add
      if (Math.abs(add) <= 1e-16 * Math.abs(sum)) break
    }
    return sign * ((2 / SQRT_PI) * sum)
  }
  return sign * (1 - erfc(ax))
}

function erfc(x) {
  if (x === 0) return 1
  if (x < 0) return 2 - erfc(-x)
  if (x < 2.6) return 1 - erf(x)
  // Laplace 连分数（修改 Lentz 算法）:
  // erfc(x) = (e^{-x^2}/sqrt(pi)) * (1 / (x + (1/2)/(x + 1/(x + (3/2)/(x + ...)))))
  const TINY = 1e-300
  let f = x
  let C = f
  let D = 0
  for (let n = 1; n < 200; n++) {
    const a = n * 0.5
    D = x + a * D
    if (Math.abs(D) < TINY) D = TINY
    D = 1 / D
    C = x + a / C
    if (Math.abs(C) < TINY) C = TINY
    const delta = C * D
    f *= delta
    if (Math.abs(delta - 1) <= 1e-15) break
  }
  return (Math.exp(-x * x) / SQRT_PI) / f
}

function normalCdf(z) {
  return 0.5 * erfc(-z / Math.SQRT2)
}

function twoSidedNormalP(z) {
  return erfc(Math.abs(z) / Math.SQRT2)
}

function normalInvCdf(p) {
  assert.ok(p > 0 && p < 1, `normalInvCdf 需要 p ∈ (0,1)，收到 ${p}`)
  let lo = -12
  let hi = 12
  for (let i = 0; i < 90; i++) {
    const mid = 0.5 * (lo + hi)
    if (normalCdf(mid) < p) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

const LANCZOS_COEFFS = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
]

function logGamma(z) {
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z)
  }
  const zm = z - 1
  let x = LANCZOS_COEFFS[0]
  for (let i = 1; i < LANCZOS_COEFFS.length; i++) {
    x += LANCZOS_COEFFS[i] / (zm + i)
  }
  const t = zm + 7.5
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x)
}

function betaContinuedFraction(x, a, b) {
  const MAX_ITER = 300
  const EPS = 1e-15
  const TINY = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < TINY) d = TINY
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAX_ITER; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < TINY) d = TINY
    c = 1 + aa / c
    if (Math.abs(c) < TINY) c = TINY
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < TINY) d = TINY
    c = 1 + aa / c
    if (Math.abs(c) < TINY) c = TINY
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) <= EPS) break
  }
  return h
}

function regIncBeta(x, a, b) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x),
  )
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betaContinuedFraction(x, a, b)) / a
  }
  return 1 - (bt * betaContinuedFraction(1 - x, b, a)) / b
}

function regUpperGamma(a, x) {
  if (x <= 0) return 1
  if (x < a + 1) {
    // 正则下不完全 Gamma 级数
    let ap = a
    let term = 1 / a
    let sum = term
    for (let n = 1; n < 300; n++) {
      ap += 1
      term *= x / ap
      sum += term
      if (Math.abs(term) <= 1e-16 * Math.abs(sum)) break
    }
    const lower = sum * Math.exp(-x + a * Math.log(x) - logGamma(a))
    return Math.max(0, 1 - lower)
  }
  // Legendre 连分数
  const TINY = 1e-300
  let b = x + 1 - a
  let c = 1 / TINY
  let d = 1 / b
  let h = d
  for (let i = 1; i < 300; i++) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b
    if (Math.abs(d) < TINY) d = TINY
    c = b + an / c
    if (Math.abs(c) < TINY) c = TINY
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) <= 1e-15) break
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h
}

function studentTTwoSidedP(t, df) {
  return regIncBeta(df / (df + t * t), df / 2, 0.5)
}

function studentTCdf(t, df) {
  const tail = 0.5 * studentTTwoSidedP(t, df)
  return t >= 0 ? 1 - tail : tail
}

function studentTInvCdf(p, df) {
  let lo = -100
  let hi = 100
  while (studentTCdf(lo, df) > p) lo *= 2
  while (studentTCdf(hi, df) < p) hi *= 2
  for (let i = 0; i < 100; i++) {
    const mid = 0.5 * (lo + hi)
    if (studentTCdf(mid, df) < p) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

function chi2UpperTail(x, df) {
  return regUpperGamma(df / 2, x / 2)
}

function fUpperTail(fVal, df1, df2) {
  return regIncBeta(df2 / (df2 + df1 * fVal), df2 / 2, df1 / 2)
}

// 精确双侧非中心 t 功效：
// T = (Z + ncp) / W，其中 Z ~ N(0,1)，W = sqrt(V/df) 独立，V ~ χ²(df)。
// P(|T| > tCrit) = ∫_0^∞ [Φ(ncp - tCrit*w) + Φ(-ncp - tCrit*w)] f_W(w) dw
function logScaledChiPdf(w, df) {
  if (w <= 0) return -Infinity
  const v = df * w * w
  return (
    Math.log(2 * df * w) +
    (df / 2 - 1) * Math.log(v) -
    0.5 * v -
    (df / 2) * Math.log(2) -
    logGamma(df / 2)
  )
}

function integrateCompositeSimpson(fn, a, b, panels) {
  assert.ok(panels % 2 === 0, 'Simpson 分段数必须为偶数')
  const h = (b - a) / panels
  let sum = fn(a) + fn(b)
  for (let i = 1; i < panels; i++) {
    sum += (i % 2 === 1 ? 4 : 2) * fn(a + i * h)
  }
  return (h / 3) * sum
}

function noncentralTTwoSidedPower(df, ncp, tCrit) {
  // w 的均值约 1、标准差约 1/sqrt(2*df)，取 ±12σ 截断并确保下界 >= 0
  const sigmaW = 1 / Math.sqrt(2 * df)
  const wLo = Math.max(0, 1 - 12 * sigmaW)
  const wHi = 1 + 12 * sigmaW
  const mass = integrateCompositeSimpson((w) => Math.exp(logScaledChiPdf(w, df)), wLo, wHi, 800)
  assertClose(mass, 1, 1e-10, `noncentralT 归一化积分质量 (df=${df})`)
  return integrateCompositeSimpson(
    (w) => Math.exp(logScaledChiPdf(w, df)) * (normalCdf(ncp - tCrit * w) + normalCdf(-ncp - tCrit * w)),
    wLo,
    wHi,
    800,
  )
}

// 精确 BigInt 组合数 C(n, k)
function combBigInt(n, k) {
  if (k < 0 || k > n) return 0n
  const kk = Math.min(k, n - k)
  let num = 1n
  let den = 1n
  for (let i = 1; i <= kk; i++) {
    num *= BigInt(n - kk + i)
    den *= BigInt(i)
  }
  return num / den
}

// Fisher 精确 2×2 双侧 p（按小于等于观测表概率求和）
function fisherExactTwoSided(a, b, c, d) {
  const r1 = a + b
  const r2 = c + d
  const c1 = a + c
  const n = r1 + r2
  const denom = combBigInt(n, c1)
  const obsWay = combBigInt(r1, a) * combBigInt(r2, c1 - a)
  const kMin = Math.max(0, c1 - r2)
  const kMax = Math.min(r1, c1)
  let num = 0n
  for (let k = kMin; k <= kMax; k++) {
    const way = combBigInt(r1, k) * combBigInt(r2, c1 - k)
    if (way <= obsWay) num += way
  }
  return { numerator: num, denominator: denom, pValue: Number(num) / Number(denom) }
}

// McNemar 精确二项双侧 p（p0 = 0.5）
function mcnemarExactTwoSided(b, c) {
  const n = b + c
  const kObs = Math.min(b, c)
  const denom = 1n << BigInt(n)
  let tail = 0n
  for (let k = 0; k <= kObs; k++) {
    tail += combBigInt(n, k)
  }
  const num = tail * 2n
  const clamped = num > denom ? denom : num
  return { numerator: clamped, denominator: denom, pValue: Number(clamped) / Number(denom) }
}

// 组合全枚举器：枚举从 0..n-1 中取 k 个下标
function forEachCombination(n, k, callback) {
  const chosen = new Array(k)
  function dfs(start, depth) {
    if (depth === k) {
      callback(chosen)
      return
    }
    const maxStart = n - (k - depth)
    for (let i = start; i <= maxStart; i++) {
      chosen[depth] = i
      dfs(i + 1, depth + 1)
    }
  }
  dfs(0, 0)
}

function median(arr) {
  const sorted = [...arr].sort((x, y) => x - y)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid])
}

// Mann-Whitney U 与 Vargha-Delaney Â（含平局 0.5 项）
function mannWhitneyU(x, y, direction = 'greater') {
  let u = 0
  let strictWins = 0
  let ties = 0
  for (const xi of x) {
    for (const yj of y) {
      if (xi === yj) {
        u += 0.5
        ties += 1
      } else if (direction === 'greater' ? xi > yj : xi < yj) {
        u += 1
        strictWins += 1
      }
    }
  }
  const totalPairs = x.length * y.length
  return {
    u,
    aHat: u / totalPairs,
    pStrict: strictWins / totalPairs,
    pTie: ties / totalPairs,
    totalPairs,
  }
}

// ============================================================================
// 0. 注册表来源核验与独立数学库自检
// ============================================================================

test('RICH_CARD_BY_ID 完整覆盖目标 13 卡，且独立纯 JS 特殊函数精度达标', () => {
  for (const id of ALL_13_IDS) {
    assert.ok(RICH_CARD_BY_ID[id], `RICH_CARD_BY_ID 缺少 ${id}`)
    assert.equal(RICH_CARD_BY_ID[id].id, id, `${id} 字段 id 须匹配键名`)
  }
  // 区分 batch2（扁平 schema: origin.summary / coreCase.slice）与 batch3（对象 schema: origin.body / coreCase.setup）
  for (const id of TARGET_BATCH2_IDS) {
    assert.equal(typeof RICH_CARD_BY_ID[id].formula, 'string', `${id} 应来自 batch2 扁平 schema`)
  }
  for (const id of TARGET_BATCH3_IDS) {
    assert.equal(typeof RICH_CARD_BY_ID[id].formula?.expr, 'string', `${id} 应来自 batch3 对象 schema`)
  }

  // 数学库基准点核验
  assertClose(erfc(0), 1, 1e-15, 'erfc(0)')
  assertClose(erfc(1), 0.15729920705028513, 1e-14, 'erfc(1)')
  assertClose(erfc(2), 0.004677734981047266, 1e-14, 'erfc(2)')
  assertClose(erfc(3.5), 7.430983723650118e-7, 1e-15, 'erfc(3.5)')
  assertClose(normalInvCdf(0.975), 1.959963984540054, 1e-12, 'z_{0.975}')
  assertClose(normalInvCdf(0.8), 0.8416212335729143, 1e-12, 'z_{0.80}')
  // χ²(1) 尾部与双侧正态 p 恒等
  assertClose(chi2UpperTail(3.841458820694124, 1), 0.05, 1e-10, 'chi2(1) 0.05 临界值')
  // F(2, ν) 闭式恒等式: P(F > f) = (1 + 2f/ν)^(-ν/2)
  assertClose(fUpperTail(8.125, 2, 27), Math.pow(1 + (2 * 8.125) / 27, -13.5), 1e-13, 'F(2,27) 闭式交叉校验')
  // 零效应非中心 t 功效必须等于 α=0.05
  const tCrit48 = studentTInvCdf(0.975, 48)
  assertClose(noncentralTTwoSidedPower(48, 0, tCrit48), 0.05, 1e-10, 'ncp=0 时非中心 t 功效应等于 α')
})

// ============================================================================
// 1. significance（batch2）：z 与双侧 p
// ============================================================================

test('significance：包装机 z 检验与百万曝光 A/B 双侧 p 独立复算', () => {
  const txt = cardText('significance')
  const mu0 = 100
  const sigma = 10
  const xBar = 102

  const se25 = sigma / Math.sqrt(25)
  const z25 = (xBar - mu0) / se25
  const p25 = twoSidedNormalP(z25)
  assertClose(se25, 2, 1e-12, 'n=25 SE')
  assertClose(z25, 1.0, 1e-12, 'n=25 z')
  assertClose(p25, 0.31731050786291415, 1e-12, 'n=25 双侧 p')
  assert.ok(p25 >= 0.05 && txt.includes('0.3173'), '卡片须准确标注 n=25 双侧 p ≈ 0.3173')

  const se100 = sigma / Math.sqrt(100)
  const z100 = (xBar - mu0) / se100
  const p100 = twoSidedNormalP(z100)
  assertClose(se100, 1, 1e-12, 'n=100 SE')
  assertClose(z100, 2.0, 1e-12, 'n=100 z')
  assertClose(p100, 0.04550026389635842, 1e-12, 'n=100 双侧 p')
  assert.ok(p100 < 0.05 && txt.includes('0.0455'), '卡片须准确标注 n=100 双侧 p ≈ 0.0455')
  // n 扩大 4 倍 -> SE 减半、|z| 翻倍
  assertClose(se100, se25 / 2, 1e-12, 'n×4 SE 减半')
  assertClose(z100, z25 * 2, 1e-12, 'n×4 |z| 翻倍')

  // transferPractice：每组 100 万曝光，3.00% vs 3.07% 合并比例双侧 z 检验
  const n1 = 1_000_000
  const n2 = 1_000_000
  const p1 = 0.03
  const p2 = 0.0307
  const pPool = (n1 * p1 + n2 * p2) / (n1 + n2)
  const sePool = Math.sqrt(pPool * (1 - pPool) * (1 / n1 + 1 / n2))
  const zAB = (p2 - p1) / sePool
  const pAB = twoSidedNormalP(zAB)
  assertClose(zAB, 2.885335, 1e-5, 'A/B z')
  assertClose(pAB, 0.003910, 1e-5, 'A/B 双侧 p')
  assert.ok(txt.includes('2.89') && txt.includes('0.0039') && txt.includes('0.004'), '卡片须准确标注 z≈2.89 与 p≈0.0039/0.004')
  assert.ok(25 - 80 < 0, '统计显著但经济净收益为负')
})

// ============================================================================
// 2. power（batch2）：正态近似、精确非中心 t 功效与 Math.ceil 取整
// ============================================================================

test('power：样本量预算 142/组、正态与精确非中心 t 功效独立复算', () => {
  const txt = cardText('power')
  const alpha = 0.05
  const powerTarget = 0.8
  const zAlphaExact = normalInvCdf(1 - alpha / 2)
  const zBetaExact = normalInvCdf(powerTarget)

  // 教学试点：δ=5, σ=15, d=1/3
  const nApproxRounded = (2 * Math.pow(1.96 + 0.84, 2) * 15 * 15) / (5 * 5)
  const nApproxExactZ = (2 * Math.pow(zAlphaExact + zBetaExact, 2) * 15 * 15) / (5 * 5)
  assertClose(nApproxRounded, 141.12, 1e-10, '1.96+0.84 样本量')
  assertClose(nApproxExactZ, 141.27983521828358, 1e-6, '精确 z 样本量')
  assert.equal(Math.ceil(nApproxRounded), 142, '粗 z 向上取整应为 142/组')
  assert.equal(Math.ceil(nApproxExactZ), 142, '精确 z 向上取整应为 142/组')
  assert.ok(
    txt.includes('141.1') && txt.includes('141.3') && txt.includes('142') && txt.includes('284'),
    '卡片须准确标注 141.1 / 141.3 / 142 人/组 / 共 284 人',
  )

  // 每组 n=25 时：正态近似功效 vs 精确非中心 t 功效（df=48）
  const nSub = 25
  const ncp = 5 / (15 * Math.sqrt(2 / nSub))
  const normalPower = normalCdf(ncp - zAlphaExact) + normalCdf(-ncp - zAlphaExact)
  const tCrit = studentTInvCdf(1 - alpha / 2, 2 * nSub - 2)
  const exactTPower = noncentralTTwoSidedPower(2 * nSub - 2, ncp, tCrit)
  assertClose(normalPower * 100, 21.783, 0.05, 'n=25 正态近似功效(%)')
  assertClose(exactTPower * 100, 21.11, 0.08, 'n=25 精确非中心 t 功效(%)')
  assert.ok(txt.includes('21.1%') && txt.includes('21.8%'), '卡片须准确标注精确 t 功效 21.1% 与正态近似 21.8%')

  // 反验：n=142/组时，正态近似功效已 >= 80%，而精确非中心 t 功效因未知 σ 的自由度损耗略低于 80%（≈79.93%），n=143/组才首次跨过 80%
  const ncp142 = 5 / (15 * Math.sqrt(2 / 142))
  const normalPower142 = normalCdf(ncp142 - zAlphaExact) + normalCdf(-ncp142 - zAlphaExact)
  const power142 = noncentralTTwoSidedPower(2 * 142 - 2, ncp142, studentTInvCdf(1 - alpha / 2, 2 * 142 - 2))
  const ncp143 = 5 / (15 * Math.sqrt(2 / 143))
  const power143 = noncentralTTwoSidedPower(2 * 143 - 2, ncp143, studentTInvCdf(1 - alpha / 2, 2 * 143 - 2))
  assert.ok(normalPower142 >= 0.8 && normalPower142 < 0.805, `n=142/组 正态近似功效应刚过 80%，实得 ${(normalPower142 * 100).toFixed(2)}%`)
  assertClose(power142 * 100, 79.93, 0.05, 'n=142/组 精确非中心 t 功效(%)')
  assert.ok(power142 < 0.8 && power143 >= 0.8, `精确非中心 t 须在 n=143/组 首次跨过 80%，实得 n=142: ${(power142 * 100).toFixed(2)}%, n=143: ${(power143 * 100).toFixed(2)}%`)

  // transferPractice：δ=0.4, σ=1.6
  const nCoffeeRounded = (2 * Math.pow(2.8, 2) * 1.6 * 1.6) / (0.4 * 0.4)
  const nCoffeeExactZ = (2 * Math.pow(zAlphaExact + zBetaExact, 2) * 1.6 * 1.6) / (0.4 * 0.4)
  assertClose(nCoffeeRounded, 250.88, 1e-10, '咖啡实验 2.80 样本量')
  assertClose(nCoffeeExactZ, 251.16415149917083, 1e-6, '咖啡实验精确 z 样本量')
  assert.equal(Math.ceil(nCoffeeRounded), 251)
  assert.equal(Math.ceil(nCoffeeExactZ), 252)
  assert.ok(
    txt.includes('250.9') && txt.includes('251') && txt.includes('251.2') && txt.includes('252'),
    '卡片须准确标注咖啡实验 250.9/251 与 251.2/252',
  )

  // δ 减半 => 样本量 4 倍
  const ratio = (1 / Math.pow(2, 2)) / (1 / Math.pow(4, 2))
  assert.equal(ratio, 4, 'δ 减半样本量应增至 4 倍')
})

// ============================================================================
// 3. multiplicity（batch2）：FWER / Bonferroni / BH + 新 ROBIN 口径
// ============================================================================

test('multiplicity：FWER=1−0.95^20≈64.2%、Bonferroni 与 BH-FDR 独立复算', () => {
  const txt = cardText('multiplicity')
  const fwer20 = 1 - Math.pow(1 - 0.05, 20)
  assertClose(fwer20 * 100, 64.15140775914581, 1e-10, 'm=20 独立无效 FWER(%)')
  assert.equal((fwer20 * 100).toFixed(1), '64.2')

  const bonf20 = 0.05 / 20
  assertClose(bonf20, 0.0025, 1e-12, 'Bonferroni m=20 门槛')
  const bh20Rank1 = (1 / 20) * 0.05
  assertClose(bh20Rank1, 0.0025, 1e-12, 'BH m=20 k=1 门槛')
  assert.ok(0.018 > bonf20 && 0.018 > bh20Rank1, 'p=0.018 未过 Bonferroni 与 BH')
  assert.ok(txt.includes('0.0025') && txt.includes('0.018'), '卡片须含 0.0025 与 0.018 对照')

  // transferPractice：5 项 p 值排序 [0.008, 0.019, 0.042, 0.210, 0.650]
  const pVals = [0.008, 0.019, 0.042, 0.21, 0.65]
  const m = pVals.length
  const bonf5 = 0.05 / m
  const bonfRejected = pVals.filter((p) => p <= bonf5)
  assert.deepEqual(bonfRejected, [0.008], 'Bonferroni(m=5) 仅拒绝第 1 项')

  const bhThresholds = pVals.map((_, idx) => ((idx + 1) / m) * 0.05)
  assert.deepEqual(
    bhThresholds.map((v) => Number(v.toFixed(6))),
    [0.01, 0.02, 0.03, 0.04, 0.05],
    'BH 门槛序列',
  )
  let kStar = 0
  for (let i = 0; i < m; i++) {
    if (pVals[i] <= bhThresholds[i]) kStar = i + 1
  }
  assert.equal(kStar, 2, 'BH(q=0.05) 应得 k*=2（前 2 项显著）')
  assert.ok(txt.includes('0.010') && txt.includes('0.020') && txt.includes('0.030') && txt.includes('k*=2'))
})

test('multiplicity（ROBIN 新口径）：含 64.2%，不含「几乎必然」与「极可能属假阳性」', () => {
  const txt = cardText('multiplicity')
  assert.ok(txt.includes('64.2%'), 'multiplicity 必须明确含 64.2%')
  assert.ok(!txt.includes('几乎必然'), 'multiplicity 不得含「几乎必然」')
  assert.ok(!txt.includes('极可能属假阳性'), 'multiplicity 不得含「极可能属假阳性」')
})

// ============================================================================
// 4. paired（batch2）：配对 t vs 错用独立 t
// ============================================================================

test('paired：配对 SE/t/df 与错用独立 SE/t 独立复算', () => {
  const txt = cardText('paired')
  const n = 12
  const sdBaseline = 80
  const dBar = 20
  const sDiff = 6

  // 错用独立等方差两样本 SE = sd * sqrt(1/n + 1/n)
  const seInd = sdBaseline * Math.sqrt(1 / n + 1 / n)
  const tInd = dBar / seInd
  const pInd = studentTTwoSidedP(tInd, 2 * n - 2)
  assertClose(seInd, 32.65986323710904, 1e-10, '错用独立 SE')
  assertClose(tInd, 0.6123724356957945, 1e-10, '错用独立 t')
  assert.ok(pInd > 0.5, `错用独立 t 应不显著，p=${pInd}`)

  // 正确配对 t（df = n - 1 = 11）
  const df = n - 1
  const sePaired = sDiff / Math.sqrt(n)
  const tPaired = dBar / sePaired
  const pPaired = studentTTwoSidedP(tPaired, df)
  assert.equal(df, 11, '配对自由度 df = n - 1 = 11')
  assertClose(sePaired, 1.7320508075688774, 1e-10, '配对 SE')
  assertClose(tPaired, 11.547005383792516, 1e-10, '配对 t')
  assert.ok(pPaired < 0.001, `配对 p 应 < 0.001，实得 ${pPaired}`)

  // 方差恒等式反推组内相关系数合法性: r = (s1^2 + s2^2 - sd^2)/(2*s1*s2) ∈ [-1, 1]
  const impliedR = (2 * sdBaseline * sdBaseline - sDiff * sDiff) / (2 * sdBaseline * sdBaseline)
  assert.ok(impliedR > 0.99 && impliedR <= 1, `隐含配对相关系数须合法，实得 ${impliedR}`)

  assert.ok(
    txt.includes('32.7') &&
      txt.includes('0.61') &&
      txt.includes('1.73') &&
      txt.includes('11.55') &&
      txt.includes('df = n - 1 = 11'),
    '卡片须准确标注 32.7 / 0.61 / 1.73 / 11.55 / df = n - 1 = 11',
  )
})

// ============================================================================
// 5. hypothesis-test（batch2）：χ²、Fisher 精确超几何双侧 p、McNemar 精确二项双侧 p
// ============================================================================

test('hypothesis-test：Pearson χ²、Cramér V、Fisher 超几何与 McNemar 精确二项双侧 p', () => {
  const txt = cardText('hypothesis-test')

  // 案例 A：大样本 2×2 表 [[48, 12], [36, 24]]
  const obsA = [
    [48, 12],
    [36, 24],
  ]
  const rowSumsA = obsA.map((r) => r[0] + r[1])
  const colSumsA = [obsA[0][0] + obsA[1][0], obsA[0][1] + obsA[1][1]]
  const totalA = rowSumsA[0] + rowSumsA[1]
  let chi2A = 0
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const e = (rowSumsA[i] * colSumsA[j]) / totalA
      assert.ok(e >= 5, '案例 A 期望频数应均 ≥ 5')
      chi2A += ((obsA[i][j] - e) ** 2) / e
    }
  }
  const pChi2A = chi2UpperTail(chi2A, 1)
  const cramersV = Math.sqrt(chi2A / totalA)
  assertClose(chi2A, 40 / 7, 1e-12, '案例 A Pearson χ²')
  assertClose(pChi2A, 0.0168274, 1e-5, '案例 A χ² p')
  assertClose(cramersV, Math.sqrt(1 / 21), 1e-12, '案例 A Cramér V')
  // 代数等价验证：无连续性校正 2×2 Pearson χ² === 两比例合并 z²
  const p1 = 48 / 60
  const p2 = 36 / 60
  const pPool = 84 / 120
  const zPool = (p1 - p2) / Math.sqrt(pPool * (1 - pPool) * (1 / 60 + 1 / 60))
  assertClose(zPool * zPool, chi2A, 1e-12, 'χ² = z² 等价恒等式')
  assert.ok(txt.includes('42') && txt.includes('18') && txt.includes('5.714') && txt.includes('0.017') && txt.includes('0.218'))

  // 案例 B：小样本 2×2 表 [[7, 1], [3, 5]]，最小期望频数 3 < 5 -> Fisher 精确检验
  const minExpB = (8 * 6) / 16
  assert.equal(minExpB, 3, '案例 B 最小期望频数应为 3')
  const fisherB = fisherExactTwoSided(7, 1, 3, 5)
  assert.equal(fisherB.numerator, 952n, 'Fisher 精确分子应为 952')
  assert.equal(fisherB.denominator, 8008n, 'Fisher 精确分母 C(16,10) 应为 8008')
  assertClose(fisherB.pValue, 17 / 143, 1e-14, 'Fisher 双侧精确 p')
  assert.ok(fisherB.pValue > 0.05 && txt.includes('0.119'), '卡片须准确标注 Fisher 双侧 p ≈ 0.119')

  // transferPractice：McNemar 配对表（20/16/4/10，共 50 人，不一致格 b=16, c=4）
  const mcnemar = mcnemarExactTwoSided(16, 4)
  assert.equal(mcnemar.numerator, 12392n, 'McNemar 精确分子应为 12392')
  assert.equal(mcnemar.denominator, 1048576n, 'McNemar 精确分母 2^20 应为 1048576')
  assertClose(mcnemar.pValue, 0.01181793212890625, 1e-14, 'McNemar 二项精确双侧 p')
  assert.ok(txt.includes('0.012') && txt.includes('0.0118'), '卡片须准确标注 McNemar p ≈ 0.012（0.0118）')
})

// ============================================================================
// 6. anova（batch2）：MSB / MSW / F / p / η² 与 k=2 等价校验
// ============================================================================

test('anova：单因素 ANOVA MSB/MSW/F/p/η² 与 k=2 F=t² 恒等式复算', () => {
  const txt = cardText('anova')
  const k = 3
  const nPer = 10
  const N = k * nPer
  const means = [510, 545, 520]
  const grandMean = means.reduce((a, b) => a + b, 0) / k
  const ssb = means.reduce((acc, m) => acc + nPer * (m - grandMean) ** 2, 0)
  const dfB = k - 1
  const dfW = N - k
  const msb = ssb / dfB
  const msw = 20 * 20
  const ssw = msw * dfW
  const sst = ssb + ssw
  const fVal = msb / msw
  const pVal = fUpperTail(fVal, dfB, dfW)
  const eta2 = ssb / sst

  assertClose(grandMean, 525, 1e-12, '总均值')
  assertClose(msb, 3250, 1e-12, 'MSB')
  assertClose(msw, 400, 1e-12, 'MSW')
  assertClose(fVal, 8.125, 1e-12, 'F(2,27)')
  assertClose(pVal, Math.pow(1 + (2 * 8.125) / 27, -13.5), 1e-12, 'F(2,27) p')
  assertClose(eta2, 65 / 173, 1e-12, 'η²')
  assert.ok(
    txt.includes('3250') && txt.includes('400') && txt.includes('8.125') && txt.includes('0.0017') && txt.includes('0.376'),
    '卡片须准确标注 3250 / 400 / 8.125 / 0.0017 / 0.376',
  )

  // k=2 恒等式：等方差 ANOVA F === 两样本等方差 t²
  const g1 = [12, 15, 14, 16, 13]
  const g2 = [18, 20, 17, 21, 19]
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length
  const m1 = mean(g1)
  const m2 = mean(g2)
  const mAll = mean([...g1, ...g2])
  const ssb2 = g1.length * (m1 - mAll) ** 2 + g2.length * (m2 - mAll) ** 2
  const ssw2 =
    g1.reduce((s, v) => s + (v - m1) ** 2, 0) + g2.reduce((s, v) => s + (v - m2) ** 2, 0)
  const f2 = ssb2 / (ssw2 / (g1.length + g2.length - 2))
  const sp2 = ssw2 / (g1.length + g2.length - 2)
  const t2 = (m1 - m2) / Math.sqrt(sp2 * (1 / g1.length + 1 / g2.length))
  assertClose(f2, t2 * t2, 1e-12, 'k=2 时 F = t²')
})

// ============================================================================
// 7. backtest（batch2）：MAE / RMSE 排名反转与 Pinball 非对称最优分位
// ============================================================================

test('backtest：MAE/RMSE 反转、RMSE≥MAE 不等式与 Pinball 80% 最优分位', () => {
  const txt = cardText('backtest')
  const yTrue = [10, 10, 10]
  const predA = [10, 10, 16]
  const predB = [13, 13, 13]

  const mae = (y, yh) => y.reduce((s, v, i) => s + Math.abs(v - yh[i]), 0) / y.length
  const rmse = (y, yh) => Math.sqrt(y.reduce((s, v, i) => s + (v - yh[i]) ** 2, 0) / y.length)

  const maeA = mae(yTrue, predA)
  const rmseA = rmse(yTrue, predA)
  const maeB = mae(yTrue, predB)
  const rmseB = rmse(yTrue, predB)

  assertClose(maeA, 2.0, 1e-12, '甲 MAE')
  assertClose(rmseA, Math.sqrt(12), 1e-12, '甲 RMSE')
  assertClose(maeB, 3.0, 1e-12, '乙 MAE')
  assertClose(rmseB, 3.0, 1e-12, '乙 RMSE')
  assert.ok(maeA < maeB && rmseA > rmseB, 'MAE 与 RMSE 必须给出相反排名')
  assert.ok(rmseA >= maeA && rmseB >= maeB, '恒有 RMSE ≥ MAE')
  assert.ok(txt.includes('2.0') && txt.includes('3.46') && txt.includes('3.0'))

  // Pinball 非对称损失：少烤亏 cU=12，多烤亏 cO=3 => 最优分位 τ* = 12/(12+3) = 0.80
  const cU = 12
  const cO = 3
  const tauStar = cU / (cU + cO)
  assertClose(tauStar, 0.8, 1e-12, '报童/Pinball 最优分位')
  assert.ok(txt.includes('12/(12+3) = 80%'))

  // 数值验算：在需求均匀分布 [0, 100] 上，期望非对称成本与 Pinball 期望严格在 q=80 处最小
  const samples = Array.from({ length: 1001 }, (_, i) => i * 0.1)
  const asymCost = (q) =>
    samples.reduce((s, y) => s + (y >= q ? cU * (y - q) : cO * (q - y)), 0) / samples.length
  const pinball = (q, tau) =>
    samples.reduce((s, y) => s + (y >= q ? tau * (y - q) : (1 - tau) * (q - y)), 0) / samples.length
  let bestQ = -1
  let bestCost = Infinity
  for (let q = 0; q <= 100; q += 0.5) {
    const cost = asymCost(q)
    assertClose(pinball(q, tauStar), cost / (cU + cO), 1e-12, `Pinball 与非对称成本比例恒等 (q=${q})`)
    if (cost < bestCost) {
      bestCost = cost
      bestQ = q
    }
  }
  assertClose(bestQ, 80, 0.5, '期望非对称成本极小点须为 80% 分位')
})

// ============================================================================
// 8. svm（batch2）：公式边界与核函数/标准化结构不变量校验
// ============================================================================

test('svm：软间隔目标边界、几何间隔 2/||w||、RBF 核 PSD 与缩放/γ 极限不变量', () => {
  const txt = cardText('svm')
  assert.ok(txt.includes('2 / ||w||') && txt.includes('训练集上') && txt.includes('C > 0') && txt.includes('γ > 0'))
  assert.equal(600 * 0.6, 360, '600 条 6:2:2 划分训练集应为 360 条')

  // 几何间隔：平面 w·x + b = ±1 之间的垂直距离为 2 / ||w||₂
  const w = [3, 4]
  const normW = Math.hypot(...w)
  const pPlus = [w[0] / (normW * normW), w[1] / (normW * normW)] // w·x = +1
  const pMinus = [-pPlus[0], -pPlus[1]] // w·x = -1
  const dist = Math.hypot(pPlus[0] - pMinus[0], pPlus[1] - pMinus[1])
  assertClose(dist, 2 / normW, 1e-12, '支持平面几何间隔 2/||w||₂')

  // 软间隔松弛变量最优点等于 hinge loss：ξ_i* = max(0, 1 - y_i*(w·x_i + b)) ≥ 0
  const primalObj = (C, margins) =>
    0.5 * (w[0] ** 2 + w[1] ** 2) + C * margins.reduce((s, m) => s + Math.max(0, 1 - m), 0)
  assert.ok(primalObj(10, [1.2, 0.5, -0.3]) > primalObj(1, [1.2, 0.5, -0.3]), 'C 越大对越界松弛惩罚越重')
  assertClose(primalObj(100, [1.0, 2.5]), 0.5 * normW ** 2, 1e-12, '全在间隔外时 ξ*=0')

  // RBF 核：对称、对角为 1、值域 (0,1]、极限 γ→∞ 趋单位阵、γ→0+ 趋全 1 阵
  const rbf = (a, b, gamma) => {
    let d2 = 0
    for (let i = 0; i < a.length; i++) d2 += (a[i] - b[i]) ** 2
    return Math.exp(-gamma * d2)
  }
  const pts = [
    [0.0, 1000],
    [0.5, 1000],
    [0.0, 1200],
    [0.5, 1200],
  ]
  for (const gamma of [1e-6, 0.05, 100]) {
    const K = pts.map((a) => pts.map((b) => rbf(a, b, gamma)))
    for (let i = 0; i < pts.length; i++) {
      assertClose(K[i][i], 1, 1e-15, `RBF K(x_i,x_i)=1 (γ=${gamma})`)
      for (let j = 0; j < pts.length; j++) {
        assertClose(K[i][j], K[j][i], 1e-15, 'RBF 核对称')
        assert.ok(K[i][j] >= 0 && K[i][j] <= 1, 'RBF 核取值范围 [0,1]')
      }
    }
    // Cholesky/二次型验证 Gram 矩阵半正定
    const probes = [
      [1, -1, 0, 0],
      [1, -1, -1, 1],
      [0.3, 0.7, -0.5, -0.5],
      [1, 1, 1, 1],
    ]
    for (const v of probes) {
      let q = 0
      for (let i = 0; i < v.length; i++) for (let j = 0; j < v.length; j++) q += v[i] * K[i][j] * v[j]
      assert.ok(q >= -1e-12, `RBF Gram 须半正定 (γ=${gamma})，二次型=${q}`)
    }
  }
  // 极限边界校验
  assert.ok(rbf([0, 0], [1, 0], 100) < 1e-40, 'γ=100 时异点核响应趋近 0（孤岛过拟合）')
  assert.ok(rbf([0, 0], [1, 0], 1e-6) > 0.99999, 'γ→0+ 时核响应趋近 1（欠拟合常核）')

  // 未标准化量纲支配效应（电压 0.5mV vs 频率 200Hz）
  const dVoltage2 = (pts[1][0] - pts[0][0]) ** 2
  const dFreq2 = (pts[2][1] - pts[0][1]) ** 2
  assert.ok(dFreq2 / (dVoltage2 + dFreq2) > 0.99999, '未标准化时大尺度特征占比 > 99.999%')
})

// ============================================================================
// 9. permutation（batch3）：全枚举 C(12,6)=924 精确双侧 p=80/924
// ============================================================================

test('permutation：C(12,6)=924 全枚举中位数差精确双侧 80/924、单侧 40/924', () => {
  const txt = cardText('permutation')
  const groupA = [12, 14, 15, 16, 18, 45]
  const groupB = [22, 25, 28, 30, 34, 62]
  const medA = median(groupA)
  const medB = median(groupB)
  const obsDiff = medA - medB
  assertClose(medA, 15.5, 1e-12, 'A 组中位数')
  assertClose(medB, 29.0, 1e-12, 'B 组中位数')
  assertClose(obsDiff, -13.5, 1e-12, '原始中位数差')

  const pooled = [...groupA, ...groupB]
  const n = pooled.length
  const k = groupA.length
  assert.equal(Number(combBigInt(n, k)), 924, 'C(12,6) 必须等于 924')

  let total = 0
  let twoSidedExtreme = 0
  let oneSidedExtreme = 0
  const obsAbs2 = Math.round(Math.abs(obsDiff) * 2) // 用 2×中位数消除浮点误差
  forEachCombination(n, k, (idxA) => {
    total += 1
    const inA = new Uint8Array(n)
    const a = []
    const b = []
    for (const i of idxA) inA[i] = 1
    for (let i = 0; i < n; i++) {
      if (inA[i]) a.push(pooled[i])
      else b.push(pooled[i])
    }
    const diff2 = Math.round((median(a) - median(b)) * 2)
    if (Math.abs(diff2) >= obsAbs2) twoSidedExtreme += 1
    if (diff2 <= -obsAbs2) oneSidedExtreme += 1
  })
  assert.equal(total, 924, '全枚举总数必须等于 924')
  assert.equal(twoSidedExtreme, 80, '双侧极端置换数必须精确等于 80')
  assert.equal(oneSidedExtreme, 40, '单侧极端置换数必须精确等于 40')
  assertClose(twoSidedExtreme / total, 0.08658008658008658, 1e-12, '双侧精确 p')
  assertClose(oneSidedExtreme / total, 0.04329004329004329, 1e-12, '单侧精确 p')
  assert.equal(2 ** 10, 1024, '10 对配对符号翻转数 2^10 = 1024')
  assert.ok(
    txt.includes('924') &&
      txt.includes('80/924') &&
      txt.includes('0.087') &&
      txt.includes('40/924') &&
      txt.includes('0.043') &&
      txt.includes('1024'),
  )
})

// ============================================================================
// 10. proportions（batch3）：Δp / RR / SE / 95% Wald CI
// ============================================================================

test('proportions：两独立比例 Δp / RR / SE / 95% Wald CI 与低基数对照复算', () => {
  const txt = cardText('proportions')
  const n1 = 200
  const n2 = 200
  const p1 = 120 / n1
  const p2 = 130 / n2
  const deltaP = p2 - p1
  const rr = p2 / p1
  const se = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2)
  const zCrit = normalInvCdf(0.975)
  const ciLo = deltaP - zCrit * se
  const ciHi = deltaP + zCrit * se

  assertClose(deltaP * 100, 5.0, 1e-12, 'Δp (pp)')
  assertClose((rr - 1) * 100, 8.333333, 1e-4, '相对增幅 (%)')
  assertClose(se * 100, 4.8347699, 1e-5, 'SE (pp)')
  assertClose(ciLo * 100, -4.475975, 1e-4, '95% CI 下界 (pp)')
  assertClose(ciHi * 100, 14.475975, 1e-4, '95% CI 上界 (pp)')
  assert.ok(ciLo < 0 && ciHi > 0, '95% CI 应涵盖 0')
  assert.ok(n1 * p1 >= 10 && n1 * (1 - p1) >= 10 && n2 * p2 >= 10 && n2 * (1 - p2) >= 10)
  assert.ok(txt.includes('+5.0') && txt.includes('+8.3%') && txt.includes('4.83') && txt.includes('−4.5') && txt.includes('+14.5'))

  // practice：2.0% -> 3.0%
  assertClose((0.03 - 0.02) * 100, 1.0, 1e-12, '点击率 Δp = +1.0 pp')
  assertClose((0.03 / 0.02 - 1) * 100, 50.0, 1e-12, '点击率相对 +50%')
  assertClose(0.01 * 10_000, 100, 1e-12, '每万曝光多 100 点击')
})

// ============================================================================
// 11. ranks（batch3）：C(10,5)=252 全枚举 38/252、Â 平局反例 + 新 ROBIN 口径
// ============================================================================

test('ranks：C(10,5)=252 精确双侧 p=38/252、Â 反例（恒 5 得 0.5）与不等中位数反例', () => {
  const txt = cardText('ranks')
  const aOrig = [4, 5, 6, 7, 8]
  const aFault = [4, 5, 6, 7, 120]
  const b = [9, 10, 11, 12, 13]
  const mean = (arr) => arr.reduce((s, v) => s + v, 0) / arr.length

  assertClose(mean(aOrig), 6.0, 1e-12, '故障前甲均值')
  assertClose(mean(aFault), 28.4, 1e-12, '故障后甲均值')
  assertClose(mean(b), 11.0, 1e-12, '乙均值')

  const mwObs = mannWhitneyU(aFault, b, 'less')
  assert.equal(mwObs.u, 20, 'U(甲<乙) 应为 20')
  assertClose(mwObs.aHat, 0.8, 1e-12, '顺序优势 Â = 20/25 = 0.80')

  // 全枚举 C(10,5) = 252
  const pooled = [...aFault, ...b]
  const obsDev = Math.abs(mwObs.u - mwObs.totalPairs / 2)
  assert.equal(Number(combBigInt(10, 5)), 252, 'C(10,5) 必须等于 252')
  let total = 0
  let extreme = 0
  forEachCombination(10, 5, (idxA) => {
    total += 1
    const inA = new Uint8Array(10)
    const ga = []
    const gb = []
    for (const i of idxA) inA[i] = 1
    for (let i = 0; i < 10; i++) {
      if (inA[i]) ga.push(pooled[i])
      else gb.push(pooled[i])
    }
    const { u } = mannWhitneyU(ga, gb, 'less')
    if (Math.abs(u - 12.5) >= obsDev - 1e-12) extreme += 1
  })
  assert.equal(total, 252)
  assert.equal(extreme, 38, '双侧精确极端数必须等于 38')
  assertClose(extreme / total, 38 / 252, 1e-14, '双侧精确 p = 38/252')
  assert.ok(txt.includes('28.4') && txt.includes('20/25') && txt.includes('0.80') && txt.includes('38/252') && txt.includes('0.151'))

  // 关键反例 1：两组恒为 5 时，纯 P(X>Y)=0，含 0.5 平局修正的 Â = U/(n1*n2) = P(X>Y)+0.5*P(X=Y) = 0.5
  const constX = [5, 5, 5, 5, 5]
  const constY = [5, 5, 5, 5, 5]
  const mwTie = mannWhitneyU(constX, constY, 'greater')
  assert.equal(mwTie.pStrict, 0, '两组恒 5 时纯 P(X>Y) 必须为 0（而非 0.5）')
  assert.equal(mwTie.pTie, 1, '两组恒 5 时 P(X=Y) 必须为 1')
  assertClose(mwTie.aHat, mwTie.pStrict + 0.5 * mwTie.pTie, 1e-15, 'Â = P(X>Y) + 0.5 P(X=Y)')
  assertClose(mwTie.aHat, 0.5, 1e-15, '两组恒 5 时 Â = U/(n1*n2) 必须等于 0.5')

  // 关键反例 2：无平局且 P(X>Y)=0.5，但中位数不相等（分布不同形）
  const asymX = [0, 3, 6, 6] // median 4.5
  const asymY = [1, 2, 4, 7] // median 3.0
  const mwAsym = mannWhitneyU(asymX, asymY, 'greater')
  assert.equal(mwAsym.pTie, 0)
  assertClose(mwAsym.pStrict, 0.5, 1e-15, '不等中位数反例仍可满足 P(X>Y)=0.5')
  assert.notEqual(median(asymX), median(asymY), '反例中位数必须不同')
})

test('ranks（ROBIN 新口径）：含 \\hat{A} 或 0.5 平局项与可交换/同分布前提，不再单以 P(X>Y)=0.5 作通用零假设', () => {
  const txt = cardText('ranks')
  const hasAHatOrTie05 =
    txt.includes('\\hat{A}') ||
    /0\.5[^。\n；]{0,12}P\(\s*X\s*=\s*Y\s*\)|平局[^。\n；]{0,8}0\.5|\\tfrac\{1\}\{2\}\s*\\mathbb\{I\}\(X_i\s*=\s*Y_j\)/.test(txt)
  assert.ok(hasAHatOrTie05, 'ranks 须含 \\hat{A} 或 0.5 平局项')
  assert.ok(/可交换|同分布/.test(txt), 'ranks 须明确说明可交换或同分布前提')
  assert.ok(
    !/一般检验随机优势\s*P\(\s*X\s*>\s*Y\s*\)\s*=\s*0\.5/.test(txt),
    'ranks 不得再将 P(X>Y)=0.5 单独当作通用零假设',
  )
  // 若出现“检验/原假设/零假设 ... P(X>Y)=0.5”，必须带否定限定或平局项说明
  const bareNullMatch = txt.match(/(?:一般|通常|默认)?(?:检验|原假设|零假设)[^。\n；]{0,14}P\(\s*X\s*>\s*Y\s*\)\s*=\s*0\.5(?!\s*\+)/)
  if (bareNullMatch) {
    const snippet = bareNullMatch[0]
    assert.ok(
      /不[是仅再]|并非|而非|不能|不再|可交换|同分布|P\(\s*X\s*=\s*Y\s*\)/.test(snippet),
      `ranks 疑似仍将 P(X>Y)=0.5 单独当通用零假设: "${snippet}"`,
    )
  }
})

// ============================================================================
// 12. var（batch3）：参数计数、有效样本 T_eff 与伴随矩阵平稳边界
// ============================================================================

test('var：滞后参数计数 k²p / k(kp+1)、有效样本 T_eff 与平稳性边界复算', () => {
  const txt = cardText('var')
  const countVar = (k, p, T, withIntercept = true) => {
    const perEqLag = k * p
    const perEqTotal = perEqLag + (withIntercept ? 1 : 0)
    const sysLag = k * k * p
    const sysTotal = k * perEqTotal
    const tEff = T - p
    const dfPerEq = tEff - perEqTotal
    return { perEqLag, perEqTotal, sysLag, sysTotal, tEff, dfPerEq }
  }

  // avoidWhen: T=60, k=10, p=4
  const c1 = countVar(10, 4, 60, true)
  assert.equal(c1.perEqTotal, 41, 'VAR(4), k=10 单方程含截距参数数应为 41')
  assert.equal(c1.sysLag, 400, '总滞后参数 k²p = 400')
  assert.equal(c1.tEff, 56, '有效样本 T_eff = 60 - 4 = 56')

  // practice: k=4, p=3, T=24
  const c2 = countVar(4, 3, 24, true)
  assert.equal(c2.perEqTotal, 13, 'VAR(3), k=4 单方程参数数应为 13')
  assert.equal(c2.sysTotal, 52, '整个系统总参数数应为 52')
  assert.equal(c2.tEff, 21, '有效样本 T_eff = 24 - 3 = 21')
  assert.equal(c2.dfPerEq, 8, '单方程剩余自由度仅 8')
  assert.ok(txt.includes('41') && txt.includes('13') && txt.includes('52') && txt.includes('21'))

  // 伴随矩阵特征根模长平稳性边界（1D AR(2) 作为 k=1 特例）
  // y_t = a1 y_{t-1} + a2 y_{t-2} => λ² - a1 λ - a2 = 0
  const maxRootModulusAR2 = (a1, a2) => {
    const disc = a1 * a1 + 4 * a2
    if (disc >= 0) {
      return Math.max(Math.abs((a1 + Math.sqrt(disc)) / 2), Math.abs((a1 - Math.sqrt(disc)) / 2))
    }
    return Math.sqrt(-a2) // 共轭复根模长
  }
  assert.ok(maxRootModulusAR2(0.5, 0.2) < 1, '平稳 AR(2) 伴随矩阵最大根模长 < 1')
  assertClose(maxRootModulusAR2(1.0, 0.0), 1.0, 1e-12, '单位根过程最大根模长 = 1（非平稳边界）')
  assert.ok(maxRootModulusAR2(0.8, 0.5) > 1, '发散 AR(2) 最大根模长 > 1')
})

// ============================================================================
// 13. naive（batch3）：季节朴素法公式边界与周期回绕结构不变量
// ============================================================================

test('naive：季节朴素回绕公式严格因果、窗口界、同余、周期性与 m=1 退化不变量', () => {
  const txt = cardText('naive')
  const snaiveIndex = (t, h, m) => {
    const k = Math.floor((h - 1) / m)
    return t + h - m * (k + 1)
  }

  for (const m of [1, 4, 7, 12, 24]) {
    for (let t = m; t <= m + 15; t++) {
      for (let h = 1; h <= 5 * m; h++) {
        const idx = snaiveIndex(t, h, m)
        // 1. 严格因果性：绝不读取未来（idx <= t）
        assert.ok(idx <= t, `未来泄漏: m=${m}, t=${t}, h=${h}, idx=${idx}`)
        // 2. 落入最近一个完整周期 [t - m + 1, t]
        assert.ok(idx >= t - m + 1, `越出最近周期下界: m=${m}, t=${t}, h=${h}, idx=${idx}`)
        // 3. 季节相位精确同余：(t + h) ≡ idx (mod m)
        assert.equal((t + h - idx) % m, 0, `相位不同余: m=${m}, t=${t}, h=${h}, idx=${idx}`)
        // 4. 关于 h 的精确周期性
        assert.equal(snaiveIndex(t, h + m, m), idx, `周期性失效: m=${m}, t=${t}, h=${h}`)
        // 5. 最小历史边界：1-indexed 数据下 t >= m 必有 idx >= 1
        assert.ok(idx >= 1, `最小历史越界: idx=${idx}`)
        // 6. m=1 时完全退化为普通朴素法 ŷ_{t+h|t} = y_t
        if (m === 1) {
          assert.equal(idx, t, `m=1 必须退化为 naive(y_t): t=${t}, h=${h}, idx=${idx}`)
        }
      }
    }
  }

  // 最小历史不足验证：t = m - 1 时 h = 1 会回绕到 idx = 0（越界）
  assert.equal(snaiveIndex(6, 1, 7), 0, '历史不足 1 完整周期（t=m-1）时 idx=0 越界')
  // practice 场景验证：t=7（今年 7 月）, h=1（预测 8 月）, m=12 => idx = -4（即去年 8 月 = 8 - 12）
  assert.equal(snaiveIndex(19, 1, 12), 8, '第 19 月（次年 7 月）预测第 20 月（次年 8 月）回绕至第 8 月（去年 8 月）')
  // coreCase MASE 校验：复杂模型 31 杯 vs 季节朴素 18 杯
  assertClose(31 / 18, 1.722222, 1e-4, 'MASE = 31/18 > 1')
  assert.ok(31 / 18 > 1 && txt.includes('MASE < 1'))
})
