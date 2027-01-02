import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { RICH_CARD_BY_ID } from '../web/src/university/cards-rich/index.js'
import { computeBayesSequence } from '../web/src/university/extraLabsMath.js'
import { CARD_BY_ID } from '../web/src/university/catalog.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const CAUSAL_PROLOGUE_PATH = resolve(__dirname, '../web/src/university/CausalPrologue.jsx')

const STATS_CARD_IDS = [
  'population',
  'sampling',
  'experiment',
  'data-cleaning',
  'quantile',
  'distribution',
  'outliers',
  'bayesian',
  'binomial',
  'interval',
  'bootstrap',
  'welch',
]

// ==================== 独立纯 JS 参考数学函数（不依赖被测模块或卡片常量） ====================

function parseSignedNumber(raw) {
  return Number(String(raw).replace(/\u2212/g, '-').trim())
}

function mustMatchNumber(text, regex, label) {
  const m = text.match(regex)
  assert.ok(m, `未能从文本中匹配到「${label}」: ${regex}`)
  const value = parseSignedNumber(m[1])
  assert.ok(Number.isFinite(value), `「${label}」解析出的值不是有限数: ${m[1]}`)
  return value
}

function roundTo(val, decimals) {
  const factor = 10 ** decimals
  return Math.round((val + Number.EPSILON * Math.sign(val || 1)) * factor) / factor
}

function assertMatchesRounded(actual, textValue, decimals, label) {
  const expectedRounded = roundTo(actual, decimals)
  assert.equal(
    expectedRounded,
    textValue,
    `${label}: 独立重算 ${actual.toFixed(decimals + 4)} 按 ${decimals} 位小数舍入应为 ${expectedRounded}，卡片文本写为 ${textValue}`,
  )
}

function mean(xs) {
  assert.ok(xs.length > 0)
  return xs.reduce((acc, x) => acc + x, 0) / xs.length
}

function sampleVariance(xs) {
  assert.ok(xs.length >= 2)
  const m = mean(xs)
  return xs.reduce((acc, x) => acc + (x - m) ** 2, 0) / (xs.length - 1)
}

function sampleStd(xs) {
  return Math.sqrt(sampleVariance(xs))
}

function sortAsc(xs) {
  return [...xs].sort((a, b) => a - b)
}

// Hyndman–Fan type 7（NumPy / R 默认 linear 插值分位数）
function quantileType7(xs, p) {
  const s = sortAsc(xs)
  const n = s.length
  const h = (n - 1) * p
  const lo = Math.floor(h)
  const hi = Math.ceil(h)
  return s[lo] + (h - lo) * (s[hi] - s[lo])
}

// Hyndman–Fan type 1（阶梯逆经验分布）
function quantileType1(xs, p) {
  const s = sortAsc(xs)
  const idx = Math.max(0, Math.min(s.length - 1, Math.ceil(s.length * p) - 1))
  return s[idx]
}

function median(xs) {
  return quantileType7(xs, 0.5)
}

function computeMad(xs) {
  const med = median(xs)
  const absDevs = xs.map((x) => Math.abs(x - med))
  return median(absDevs)
}

function ecdf(xs, threshold) {
  return xs.filter((x) => x <= threshold).length / xs.length
}

// Lanczos log-Gamma（g = 7，双精度约 1e-13）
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

// 修正 Lentz 连分式计算正则化不完全 Beta 函数 I_x(a, b)
function betaContinuedFraction(x, a, b) {
  const MAX_ITER = 300
  const EPS = 3e-14
  const FPMIN = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAX_ITER; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < EPS) break
  }
  return h
}

function regularizedIncompleteBeta(x, a, b) {
  assert.ok(x >= 0 && x <= 1, `ibeta x out of range: ${x}`)
  if (x === 0) return 0
  if (x === 1) return 1
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x),
  )
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betaContinuedFraction(x, a, b)) / a
  }
  return 1 - (bt * betaContinuedFraction(1 - x, b, a)) / b
}

// 复合 Simpson 数值积分（用于独立交叉核验正态与 t 分布 CDF/PDF）
function simpsonIntegral(fn, a, b, intervals = 2000) {
  const n = intervals % 2 === 0 ? intervals : intervals + 1
  const h = (b - a) / n
  let sum = fn(a) + fn(b)
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h)
  }
  return (sum * h) / 3
}

function standardNormalPdf(z) {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI)
}

function standardNormalCdf(z) {
  if (z === 0) return 0.5
  const sign = z < 0 ? -1 : 1
  const az = Math.abs(z)
  // 利用 Simpson 直接对标准正态密度积分（截断到 az <= 10）
  const upper = Math.min(az, 10)
  const area = simpsonIntegral(standardNormalPdf, 0, upper, 2000)
  return 0.5 + sign * area
}

function bisectCdfInverse(cdfFn, p, loInit, hiInit) {
  let lo = loInit
  let hi = hiInit
  for (let i = 0; i < 120; i++) {
    const mid = 0.5 * (lo + hi)
    if (cdfFn(mid) < p) lo = mid
    else hi = mid
    if (hi - lo < 1e-13) break
  }
  return 0.5 * (lo + hi)
}

function standardNormalInv(p) {
  return bisectCdfInverse(standardNormalCdf, p, -10, 10)
}

function studentTPdf(t, df) {
  const coef = Math.exp(logGamma((df + 1) / 2) - logGamma(df / 2)) / Math.sqrt(df * Math.PI)
  return coef * (1 + (t * t) / df) ** (-(df + 1) / 2)
}

function studentTTwoSidedP(t, df) {
  const x = df / (df + t * t)
  return regularizedIncompleteBeta(x, df / 2, 0.5)
}

function studentTCdf(t, df) {
  const twoTail = studentTTwoSidedP(t, df)
  return t >= 0 ? 1 - 0.5 * twoTail : 0.5 * twoTail
}

function studentTInv(p, df) {
  return bisectCdfInverse((t) => studentTCdf(t, df), p, -100, 100)
}

// 精确 BigInt 组合数
function comb(n, k) {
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

function binomialPmf(n, k, p) {
  return Number(comb(n, k)) * p ** k * (1 - p) ** (n - k)
}

// 独立贝叶斯赔率更新（与 extraLabsMath.js 的直接概率比率实现不同路径）
function bayesOddsUpdate(prior, lr) {
  const priorOdds = prior / (1 - prior)
  const postOdds = priorOdds * lr
  return postOdds / (1 + postOdds)
}

// 固定种子 Mulberry32 伪随机数生成器（确定性 Bootstrap 自检）
function mulberry32(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 独立验证参考数学函数本身的数值精度（避免参考实现自身出错）
test('oracle math helpers agree with numerical quadrature and exact identities', () => {
  const z975 = standardNormalInv(0.975)
  assert.ok(Math.abs(z975 - 1.959963984540054) < 1e-10)

  const z75 = standardNormalInv(0.75)
  assert.ok(Math.abs(z75 - 0.6744897501960817) < 1e-10)

  // 用 Simpson 直接积分 studentTPdf 核验 ibeta 算出的 t 分布 CDF
  for (const [tVal, df] of [[2.045, 29], [1.22, 11.5], [2.04, 50]]) {
    const cdfBeta = studentTCdf(tVal, df)
    const cdfQuad = 0.5 + simpsonIntegral((u) => studentTPdf(u, df), 0, tVal, 4000)
    assert.ok(Math.abs(cdfBeta - cdfQuad) < 1e-9, `df=${df}, t=${tVal}: ${cdfBeta} vs ${cdfQuad}`)
  }

  // 二项分布归一化
  const sum = Array.from({ length: 21 }, (_, k) => binomialPmf(20, k, 0.05)).reduce((a, b) => a + b, 0)
  assert.ok(Math.abs(sum - 1) < 1e-12)
})

// ==================== 注册表覆盖检查 ====================

test('RICH_CARD_BY_ID exposes all 12 stats-cards entries with consistent ids', () => {
  for (const id of STATS_CARD_IDS) {
    const card = RICH_CARD_BY_ID[id]
    assert.ok(card, `RICH_CARD_BY_ID missing ${id}`)
    assert.equal(card.id, id)
    assert.ok(Array.isArray(card.boundaries?.compareWith) && card.boundaries.compareWith.length >= 2)
    for (const cmp of card.boundaries.compareWith) {
      assert.ok(CARD_BY_ID.has(cmp.targetId), `${id}: compareWith targetId ${cmp.targetId} not in catalog`)
    }
  }
})

// ==================== 无 formula 概念卡（population / experiment / data-cleaning + distribution） ====================

test('oracle[concept]: population, experiment, and data-cleaning have null formula, complete structure, and boundary alignment', () => {
  const pop = RICH_CARD_BY_ID.population
  const exp = RICH_CARD_BY_ID.experiment
  const clean = RICH_CARD_BY_ID['data-cleaning']

  for (const card of [pop, exp, clean]) {
    assert.equal(card.formula, null, `${card.id} 应为无 formula 概念卡`)
    assert.equal(card.hasLab, false)
    assert.ok(card.origin?.title && card.origin?.body?.length >= 40 && card.origin?.source)
    assert.ok(card.boundaries?.useWhen?.length >= 2)
    assert.ok(card.boundaries?.avoidWhen?.length >= 2)
    assert.ok(card.boundaries?.compareWith?.length >= 2)
    assert.ok(card.coreCase?.title && card.coreCase?.setup && card.coreCase?.takeaway)
    assert.ok(card.pitfalls?.length >= 2)
  }

  // population: 1936 Literary Digest 回复率与校园扫码抽样框缺口比例
  const sentWan = mustMatchNumber(pop.origin.body, /寄出约\s*(\d+)\s*万张/, 'sent')
  const returnedWan = mustMatchNumber(pop.origin.body, /收回约\s*(\d+)\s*万份/, 'returned')
  const refLine = mustMatchNumber(pop.boundaries.useWhen[0], /<\s*(\d+)%/, 'response threshold')
  assert.ok((returnedWan / sentWan) * 100 < refLine, '1936 回复率 24% 应低于边界中 60% 排查参考线')
  assertMatchesRounded((returnedWan / sentWan) * 100, 24, 0, '1936 回复率')
  const totalStudents = mustMatchNumber(pop.coreCase.setup, /(\d+)\s*名本科生/, 'students')
  const received = mustMatchNumber(pop.coreCase.setup, /回收\s*(\d+)\s*份/, 'received')
  assert.ok(received / totalStudents < 0.1, '1800/20000 覆盖率不足 10%')
  assert.match(pop.boundaries.useWhen.join(' '), /抽样框覆盖率/)
  assert.match(pop.boundaries.useWhen.join(' '), /覆盖遗漏|自选择偏差/)
  assert.match(pop.coreCase.takeaway, /抽样框缺口/)
  assert.match(pop.boundaries.compareWith.map((c) => c.targetId).join(','), /sampling/)
  assert.match(pop.boundaries.compareWith.map((c) => c.targetId).join(','), /data-cleaning/)

  // experiment: 观察研究混杂差分解 & transferPractice 呼应 SUTVA 溢出边界
  const obsGain = mustMatchNumber(exp.coreCase.setup, /高\s*(\d+(?:\.\d+)?)\s*分/, 'obs gain')
  const baselineDiff = mustMatchNumber(exp.coreCase.setup, /原本就高\s*(\d+(?:\.\d+)?)\s*分/, 'baseline diff')
  assert.ok(baselineDiff > 0 && baselineDiff < obsGain, '基线差应小于表观差且为正')
  assertMatchesRounded((baselineDiff / obsGain) * 100, 82.7, 1, '基线差占表观差比例')
  assert.match(exp.boundaries.useWhen.join(' '), /因果/)
  assert.match(exp.boundaries.useWhen.join(' '), /随机/)
  assert.match(exp.boundaries.avoidWhen.join(' '), /溢出|串扰|SUTVA/)
  assert.equal(exp.transferPractice?.optional, true)
  assert.equal(exp.transferPractice?.outcomeKind, 'failure')
  assert.match(exp.transferPractice.reasoning, /溢出|串扰/)
  assert.match(exp.transferPractice.reasoning, /SUTVA/)

  // data-cleaning: 30 天降雨记录守恒、缺失率超 5%–10% 线、MNAR 边界与均值插补后果模拟
  const totalDays = mustMatchNumber(clean.coreCase.setup, /(\d+)\s*天日降雨量/, 'total days')
  const blankDays = mustMatchNumber(clean.coreCase.setup, /有\s*(\d+)\s*天为空白/, 'blank days')
  const sunnyDays = mustMatchNumber(clean.coreCase.setup, /(\d+)\s*天晴天/, 'sunny days')
  const stormDays = mustMatchNumber(clean.coreCase.setup, /另\s*(\d+)\s*天暴雨/, 'storm days')
  const observedDaysInTakeaway = mustMatchNumber(clean.coreCase.takeaway, /填\s*(\d+)\s*天均值/, 'observed days')
  assert.equal(sunnyDays + stormDays, blankDays, '空白天数拆分须守恒')
  assert.equal(totalDays - blankDays, observedDaysInTakeaway, '有效观测天数须等于总天数减空白天数')
  const warnUpper = mustMatchNumber(clean.boundaries.useWhen[1], /–(\d+)%/, 'missing warn upper')
  assert.ok((blankDays / totalDays) * 100 > warnUpper, '案例缺失率 20% 高于边界提示上限 10%')
  const tpMissRate = mustMatchNumber(clean.transferPractice.prompt, /缺失率达\s*(\d+)%/, 'tp miss rate')
  assert.ok(tpMissRate > warnUpper, '迁移练习缺失率 22% 高于边界提示上限 10%')
  assert.equal(clean.transferPractice.outcomeKind, 'worse')
  assert.match(clean.boundaries.avoidWhen[0], /MNAR/)
  assert.match(clean.transferPractice.reasoning, /MNAR/)

  // 独立数学 toy 模拟验证：顶部 22% MNAR 缺失后用已填答均值插补 -> 均值低估且方差压扁
  const trueSalaries = Array.from({ length: 100 }, (_, i) => 0.8 + i * 0.015) // 0.8 ~ 2.285 万元
  const observedCount = Math.round(trueSalaries.length * (1 - tpMissRate / 100))
  const observed = trueSalaries.slice(0, observedCount)
  const obsMean = mean(observed)
  const meanImputed = [...observed, ...Array(trueSalaries.length - observedCount).fill(obsMean)]
  assert.ok(mean(meanImputed) < mean(trueSalaries), '高薪 MNAR 均值插补应低估总体均值')
  assert.ok(sampleVariance(meanImputed) < sampleVariance(trueSalaries), '均值插补应人为压扁方差')
})

// ==================== sampling ====================

test('oracle[sampling]: stratified weighted mean, unweighted bias, and weight distortion factors match exact math', () => {
  const card = RICH_CARD_BY_ID.sampling
  const setup = card.coreCase.setup
  const takeaway = card.coreCase.takeaway

  const wA = mustMatchNumber(setup, /甲校区占全校\s*(\d+)%/, 'W_A') / 100
  const nPopA = mustMatchNumber(setup, /甲校区占全校\s*\d+%（(\d+)\s*人）/, 'N_A')
  const wB = mustMatchNumber(setup, /乙校区占\s*(\d+)%/, 'W_B') / 100
  const nPopB = mustMatchNumber(setup, /乙校区占\s*\d+%（(\d+)\s*人）/, 'N_B')
  const yA = mustMatchNumber(setup, /分别为\s*(\d+)%/, 'y_A') / 100
  const yB = mustMatchNumber(setup, /与\s*(\d+)%/, 'y_B') / 100

  assert.equal(wA, nPopA / (nPopA + nPopB))
  assert.equal(wB, nPopB / (nPopA + nPopB))
  assert.equal(wA + wB, 1)

  const equalMeanPct = ((yA + yB) / 2) * 100
  const weightedMeanPct = (wA * yA + wB * yB) * 100
  const absFactor = 0.5 / wB
  const relRatioFactor = (0.5 / 0.5) / (wB / wA)

  assertMatchesRounded(equalMeanPct, mustMatchNumber(takeaway, /=\s*(\d+(?:\.\d+)?)%，把乙校区/, 'unweighted mean'), 1, '等权平均')
  assertMatchesRounded(absFactor, mustMatchNumber(takeaway, /绝对权重放大\s*(\d+(?:\.\d+)?)\s*倍/, 'abs factor'), 1, '绝对权重放大倍数')
  assertMatchesRounded(relRatioFactor, mustMatchNumber(takeaway, /相对甲校区的权重比放大\s*(\d+(?:\.\d+)?)\s*倍/, 'rel factor'), 1, '相对权重比放大倍数')
  assertMatchesRounded(weightedMeanPct, mustMatchNumber(takeaway, /=\s*(\d+(?:\.\d+)?)%，才是全校/, 'weighted mean'), 1, '加权还原均值')

  // transferPractice：整群抽样 ICC > 0 时 DEFF = 1 + (m-1)*ICC > 1，SE 低估
  assert.equal(card.transferPractice?.outcomeKind, 'worse')
  const mCluster = (nPopA + nPopB) / mustMatchNumber(card.transferPractice.prompt, /分成\s*(\d+)\s*个学院/, 'clusters')
  const deffPos = 1 + (mCluster - 1) * 0.05
  assert.ok(deffPos > 1 && Math.sqrt(deffPos) > 1)
})

// ==================== quantile ====================

test('oracle[quantile]: sample sum, mean, median, ECDF(4), and high-quantile instability at n=5', () => {
  const card = RICH_CARD_BY_ID.quantile
  const match = card.coreCase.setup.match(/等待时间为\s*([\d、]+)\s*分钟/)
  assert.ok(match, '未能提取等待时间数组')
  const waits = match[1].split('、').map(Number)

  assert.equal(waits.length, mustMatchNumber(card.coreCase.setup, /(\d+)\s*位顾客/, 'n'))
  assert.equal(mean(waits), mustMatchNumber(card.coreCase.setup, /均值为\s*(\d+(?:\.\d+)?)\s*分钟/, 'mean'))
  assert.equal(median(waits), mustMatchNumber(card.coreCase.setup, /中位数（P50）为\s*(\d+(?:\.\d+)?)\s*分钟/, 'P50'))
  assert.equal(quantileType1(waits, 0.5), median(waits))
  assertMatchesRounded(
    ecdf(waits, 4) * 100,
    mustMatchNumber(card.coreCase.setup, /(\d+)%\s*的顾客等待不超过\s*4\s*分钟/, 'ECDF(4)'),
    0,
    'ECDF(4)',
  )

  const totalPersonMin = waits.reduce((a, b) => a + b, 0)
  assert.equal(totalPersonMin, mustMatchNumber(card.coreCase.takeaway, /总等待人时\s*(\d+)\s*人·分钟/, 'total person-minutes'))
  assert.equal(waits.length * mean(waits), totalPersonMin)

  // n=5 下不同 Hyndman–Fan 口径的 P90 差异剧烈（佐证"高分位波动极大"）
  const p90Type1 = quantileType1(waits, 0.9)
  const p90Type7 = quantileType7(waits, 0.9)
  assert.ok(p90Type1 - p90Type7 > 5, `type1 P90=${p90Type1} 与 type7 P90=${p90Type7} 差距应显著`)
})

// ==================== distribution ====================

test('oracle[distribution]: null formula, ECDF(5)=80%, and Tukey 1.5*IQR flags all 40 cache misses for every [1,4]/[12,15] realization', () => {
  const card = RICH_CARD_BY_ID.distribution
  assert.equal(card.formula, null, 'distribution 应为无 formula 图形诊断卡')
  assert.equal(card.hasLab, false)
  assert.match(card.boundaries.useWhen.join(' '), /直方图/)
  assert.match(card.boundaries.useWhen.join(' '), /箱线图/)
  assert.match(card.boundaries.useWhen.join(' '), /ECDF/)
  assert.match(card.boundaries.avoidWhen.join(' '), /双峰/)

  const nTotal = mustMatchNumber(card.coreCase.setup, /(\d+)\s*次请求/, 'nTotal')
  const nNormal = mustMatchNumber(card.coreCase.setup, /含\s*(\d+)\s*次正常/, 'nNormal')
  const nMiss = mustMatchNumber(card.coreCase.setup, /与\s*(\d+)\s*次缓存未命中/, 'nMiss')
  assert.equal(nNormal + nMiss, nTotal)

  const thresholdSec = mustMatchNumber(card.coreCase.takeaway, /「(\d+)\s*秒内完成比例为/, 'ECDF threshold')
  const claimedPct = mustMatchNumber(card.coreCase.takeaway, /完成比例为\s*(\d+)%/, 'ECDF pct')
  assert.ok(thresholdSec >= 4 && thresholdSec <= 12)
  assertMatchesRounded((nNormal / nTotal) * 100, claimedPct, 0, 'ECDF(5)')

  // 最坏情形边界证明：正常组在 [1, 4]、未命中在 [12, 15]
  // 在最不利分布（前 50 个取 1、中间/后 110 个取 4）下，Q1 = 1, Q3 = 4, IQR = 3 -> 上栅栏 = 8.5 < 12
  const worstCase = [
    ...Array(50).fill(1),
    ...Array(110).fill(4),
    ...Array(40).fill(12),
  ]
  const q1Worst = quantileType7(worstCase, 0.25)
  const q3Worst = quantileType7(worstCase, 0.75)
  const iqrWorst = q3Worst - q1Worst
  const upperFenceWorst = q3Worst + 1.5 * iqrWorst
  assert.ok(upperFenceWorst < 12, `最坏情形上栅栏 ${upperFenceWorst} 仍须严格低于 12 秒`)

  // 均匀合成双峰样例核对
  const uniformSample = [
    ...Array.from({ length: nNormal }, (_, i) => 1 + (3 * i) / (nNormal - 1)),
    ...Array.from({ length: nMiss }, (_, i) => 12 + (3 * i) / (nMiss - 1)),
  ]
  assert.equal(ecdf(uniformSample, thresholdSec) * 100, claimedPct)
  const uq1 = quantileType7(uniformSample, 0.25)
  const uq3 = quantileType7(uniformSample, 0.75)
  const uFence = uq3 + 1.5 * (uq3 - uq1)
  assert.equal(uniformSample.filter((x) => x > uFence).length, nMiss, '40 个缓存未命中点须全部落在箱线图上须线之外')
})

// ==================== outliers ====================

test('oracle[outliers]: constants 0.6745 & 1.4826, masking example stats, IQR fence, modified Z-score, and MAD=0 transfer', () => {
  const card = RICH_CARD_BY_ID.outliers

  // 验证 0.6745 = Phi^{-1}(0.75) 以及 1.4826 = 1 / Phi^{-1}(0.75)
  const phiInv75 = standardNormalInv(0.75)
  const cardCoef = mustMatchNumber(card.formula.symbols[2].scale, /系数\s*(\d+\.\d+)/, '0.6745')
  const cardScaleFactor = mustMatchNumber(card.boundaries.useWhen[1], /(\d+\.\d+)×MAD/, '1.4826')
  assertMatchesRounded(phiInv75, cardCoef, 4, 'Phi^-1(0.75)')
  assertMatchesRounded(1 / phiInv75, cardScaleFactor, 4, '1 / Phi^-1(0.75)')

  // 从 setup 提取 10 笔订单金额
  const arrMatch = card.coreCase.setup.match(/10\s*笔订单为\s*([\d、]+)\s*元/)
  assert.ok(arrMatch, '未能提取 10 笔订单数组')
  const orders = arrMatch[1].split('、').map(Number)
  assert.equal(orders.length, 10)

  const m = mean(orders)
  const sd = sampleStd(orders)
  const zMax = (Math.max(...orders) - m) / sd
  const med = median(orders)
  const q1 = quantileType7(orders, 0.25)
  const q3 = quantileType7(orders, 0.75)
  const iqr = q3 - q1
  const upperFence = q3 + 1.5 * iqr
  const mad = computeMad(orders)
  const modZExact = (phiInv75 * (Math.max(...orders) - med)) / mad
  const modZRoundedCoef = (cardCoef * (Math.max(...orders) - med)) / mad

  assertMatchesRounded(m, mustMatchNumber(card.coreCase.setup, /均值被拉到\s*(\d+(?:\.\d+)?)\s*元/, 'mean'), 1, '订单均值')
  assertMatchesRounded(sd, mustMatchNumber(card.coreCase.setup, /样本标准差高达\s*(\d+(?:\.\d+)?)\s*元/, 'sd'), 1, '样本标准差')
  assertMatchesRounded(zMax, mustMatchNumber(card.coreCase.setup, /常规\s*Z\s*分数仅\s*(\d+(?:\.\d+)?)/, 'classic Z'), 2, '常规 Z 分数')
  assert.ok(zMax < 3, '常规 Z 分数须漏过 3σ 阈值')

  const tk = card.coreCase.takeaway
  assertMatchesRounded(med, mustMatchNumber(tk, /中位数\s*(\d+(?:\.\d+)?)\s*元/, 'median'), 1, '中位数')
  assertMatchesRounded(q1, mustMatchNumber(tk, /Q1\s*=\s*(\d+(?:\.\d+)?)\s*元/, 'Q1'), 2, 'Q1')
  assertMatchesRounded(q3, mustMatchNumber(tk, /Q3\s*=\s*(\d+(?:\.\d+)?)\s*元/, 'Q3'), 2, 'Q3')
  assertMatchesRounded(iqr, mustMatchNumber(tk, /IQR\s*=\s*(\d+(?:\.\d+)?)\s*元/, 'IQR'), 1, 'IQR')
  assertMatchesRounded(upperFence, mustMatchNumber(tk, /上栅栏\s*(\d+(?:\.\d+)?)\s*元/, 'upper fence'), 1, '上栅栏')
  assertMatchesRounded(mad, mustMatchNumber(tk, /MAD\s*=\s*(\d+(?:\.\d+)?)\s*元/, 'MAD'), 1, 'MAD')
  const cardModZ = mustMatchNumber(tk, /修正\s*Z\s*分数达\s*(\d+(?:\.\d+)?)/, 'modified Z')
  assertMatchesRounded(modZExact, cardModZ, 1, '修正 Z（精确系数）')
  assertMatchesRounded(modZRoundedCoef, cardModZ, 1, '修正 Z（0.6745）')

  // transferPractice: 68 个 0、25 个 1、7 个 5–12 -> median=0, MAD=0
  assert.equal(card.transferPractice?.outcomeKind, 'undefined')
  const n0 = mustMatchNumber(card.transferPractice.prompt, /(\d+)\s*件为\s*0\s*条/, 'zeros')
  const n1 = mustMatchNumber(card.transferPractice.prompt, /(\d+)\s*件为\s*1\s*条/, 'ones')
  const nHi = mustMatchNumber(card.transferPractice.prompt, /(\d+)\s*件为\s*5–12\s*条/, 'high')
  assert.equal(n0 + n1 + nHi, 100)
  const scratches = [...Array(n0).fill(0), ...Array(n1).fill(1), ...Array(nHi).fill(8)]
  assert.equal(median(scratches), 0)
  assert.equal(computeMad(scratches), 0)
})

// ==================== bayesian + CausalPrologue.jsx + computeBayesSequence ====================

test('oracle[bayesian]: card text, CausalPrologue.jsx, and computeBayesSequence match independent odds-form Bayes math', () => {
  const card = RICH_CARD_BY_ID.bayesian
  assert.equal(card.hasLab, true)

  const setup = card.coreCase.setup
  const tk = card.coreCase.takeaway
  const nPeople = mustMatchNumber(setup, /(\d+)\s*人筛查/, 'N')
  const p0 = mustMatchNumber(setup, /p₀\s*=\s*(\d+(?:\.\d+)?)%/, 'p0') / 100
  const tpr = mustMatchNumber(setup, /TPR\s*=\s*(\d+(?:\.\d+)?)%/, 'TPR') / 100
  const fpr = mustMatchNumber(setup, /FPR\s*=\s*(\d+(?:\.\d+)?)%/, 'FPR') / 100

  const nSick = nPeople * p0
  const nHealthy = nPeople * (1 - p0)
  const tp = nSick * tpr
  const fn = nSick * (1 - tpr)
  const fp = nHealthy * fpr
  const totalPos = tp + fp
  const lrPos = tpr / fpr
  const lrNeg = (1 - tpr) / (1 - fpr)

  assert.ok(Math.abs(nSick - mustMatchNumber(setup, /(\d+)\s*人患病/, 'sick')) < 1e-12)
  assert.ok(Math.abs(nHealthy - mustMatchNumber(setup, /(\d+)\s*人健康/, 'healthy')) < 1e-12)
  assert.ok(Math.abs(tp - mustMatchNumber(setup, /真阳性\s*(\d+(?:\.\d+)?)\s*人/, 'TP')) < 1e-12)
  assert.ok(Math.abs(fn - mustMatchNumber(setup, /漏检\s*(\d+(?:\.\d+)?)\s*人/, 'FN')) < 1e-12)
  assert.ok(Math.abs(fp - mustMatchNumber(setup, /误报\s*(\d+(?:\.\d+)?)\s*人/, 'FP')) < 1e-12)
  assert.ok(Math.abs(lrPos * lrNeg - 1) < 1e-12, 'LR+ 与 LR- 互为倒数')

  // 独立核对 takeaway 中的自然频数分式 num / (num + den)
  const fracMatch = tk.match(/(\d+(?:\.\d+)?)\s*\/\s*\((\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)\)/)
  assert.ok(fracMatch, '未能提取 bayesian takeaway 中的真阳性占比分式')
  assert.ok(Math.abs(Number(fracMatch[1]) - tp) < 1e-12)
  assert.ok(Math.abs(Number(fracMatch[2]) - tp) < 1e-12)
  assert.ok(Math.abs(Number(fracMatch[3]) - fp) < 1e-12)

  // 独立赔率更新链
  const post1 = bayesOddsUpdate(p0, lrPos)
  const post2 = bayesOddsUpdate(post1, lrPos)
  const post3 = bayesOddsUpdate(post2, lrPos)
  const postPosThenNeg = bayesOddsUpdate(post1, lrNeg)

  assertMatchesRounded(post1 * 100, mustMatchNumber(tk, /≈\s*(\d+(?:\.\d+)?)%/, 'post1'), 1, '首次阳性后验')
  assertMatchesRounded(post2 * 100, mustMatchNumber(tk, /跃升至\s*(\d+(?:\.\d+)?)%/, 'post2'), 1, '二次独立阳性后验')
  assertMatchesRounded(post3 * 100, mustMatchNumber(tk, /达\s*(\d+(?:\.\d+)?)%/, 'post3'), 1, '三次独立阳性后验')
  assertMatchesRounded(postPosThenNeg * 100, mustMatchNumber(tk, /回落至\s*(\d+(?:\.\d+)?)%/, 'post+-'), 1, '一阳一阴后验')
  assert.ok(Math.abs(postPosThenNeg - p0) < 1e-12)

  // transferPractice：LR- = 0.05 / 0.95 = 1/19, LR+ = 19, 回落至 1.0%
  assert.equal(card.transferPractice?.outcomeKind, 'unchanged')
  assert.ok(Math.abs(lrPos - mustMatchNumber(card.transferPractice.reasoning, /LR\+\s*=\s*(\d+(?:\.\d+)?)/, 'LR+')) < 1e-12)
  const lrNegMatch = card.transferPractice.reasoning.match(/=\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*=\s*(\d+)\/(\d+)/)
  assert.ok(lrNegMatch, '未能提取迁移练习中的 LR- 化简等式')
  assert.ok(Math.abs(Number(lrNegMatch[1]) / Number(lrNegMatch[2]) - lrNeg) < 1e-12)
  assert.ok(Math.abs(Number(lrNegMatch[3]) / Number(lrNegMatch[4]) - lrNeg) < 1e-12)
  assertMatchesRounded(
    postPosThenNeg * 100,
    mustMatchNumber(card.transferPractice.reasoning, /回落到\s*(\d+(?:\.\d+)?)%/, 'tp post+-'),
    1,
    '迁移练习一阳一阴后验',
  )

  // 交叉对照 extraLabsMath.js 导出的 computeBayesSequence
  const seq = computeBayesSequence(p0, tpr, fpr, 3)
  assert.ok(Math.abs(seq.positiveChain[0].posterior - p0) < 1e-12)
  assert.ok(Math.abs(seq.positiveChain[1].posterior - post1) < 1e-12)
  assert.ok(Math.abs(seq.positiveChain[2].posterior - post2) < 1e-12)
  assert.ok(Math.abs(seq.positiveChain[3].posterior - post3) < 1e-12)
  assert.ok(Math.abs(seq.afterPosThenNeg - postPosThenNeg) < 1e-12)
  assert.ok(Math.abs(seq.lrPos - lrPos) < 1e-12)
  assert.ok(Math.abs(seq.lrNeg - lrNeg) < 1e-12)

  // 核对 CausalPrologue.jsx 中 BayesianPrologue 的真实文案数值
  const prologueSrc = readFileSync(CAUSAL_PROLOGUE_PATH, 'utf8')
  const start = prologueSrc.indexOf('function BayesianPrologue')
  const end = prologueSrc.indexOf('function RidgePrologue')
  assert.ok(start >= 0 && end > start, '未定位到 BayesianPrologue 源码块')
  const bayesBlock = prologueSrc.slice(start, end)

  assert.equal(mustMatchNumber(bayesBlock, /患病率仅\s*<code>(\d+)%<\/code>/, 'prologue p0'), p0 * 100)
  assert.equal(mustMatchNumber(bayesBlock, /灵敏度为\s*<code>(\d+)%<\/code>/, 'prologue TPR'), tpr * 100)
  assert.equal(mustMatchNumber(bayesBlock, /假阳性率）为\s*<code>(\d+)%<\/code>/, 'prologue FPR'), fpr * 100)
  assert.equal(mustMatchNumber(bayesBlock, /每\s*(\d+)\s*人约/, 'prologue N'), nPeople)
  assert.equal(mustMatchNumber(bayesBlock, /约\s*(\d+)\s*人患病/, 'prologue sick'), nSick)
  assert.ok(Math.abs(mustMatchNumber(bayesBlock, /真患病且阳性：<strong>(\d+(?:\.\d+)?)\s*人/, 'prologue TP') - tp) < 1e-12)
  assert.ok(Math.abs(mustMatchNumber(bayesBlock, /健康却误报阳性：<strong>(\d+(?:\.\d+)?)\s*人/, 'prologue FP') - fp) < 1e-12)
  const pFrac = bayesBlock.match(/首检阳性后验：<strong>(\d+(?:\.\d+)?)%<\/strong>（(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)）/)
  assert.ok(pFrac, '未匹配到 CausalPrologue 首检阳性后验分式')
  assertMatchesRounded(post1 * 100, Number(pFrac[1]), 1, 'CausalPrologue 首检阳性后验')
  assert.ok(Math.abs(Number(pFrac[2]) - tp) < 1e-12, 'CausalPrologue 分子须等于真阳性人数')
  assert.ok(Math.abs(Number(pFrac[3]) - totalPos) < 1e-12, 'CausalPrologue 分母须等于总阳性人数')
  const pApprox = bayesBlock.match(/拉低到\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*≈\s*(\d+(?:\.\d+)?)%/)
  assert.ok(pApprox, '未匹配到 CausalPrologue 说明段中的阳性占比算式')
  assert.ok(Math.abs(Number(pApprox[1]) - tp) < 1e-12)
  assert.ok(Math.abs(Number(pApprox[2]) - totalPos) < 1e-12)
  assertMatchesRounded(post1 * 100, Number(pApprox[3]), 1, 'CausalPrologue 说明段后验')
  assertMatchesRounded(
    post2 * 100,
    mustMatchNumber(bayesBlock, /跃升至\s*(\d+(?:\.\d+)?)%/, 'prologue post2'),
    1,
    'CausalPrologue 二次阳性后验',
  )
})

// ==================== binomial ====================

test('oracle[binomial]: exact BigInt combinations confirm E[X], P(X=2), and P(X>=2) in card text', () => {
  const card = RICH_CARD_BY_ID.binomial
  const p = mustMatchNumber(card.coreCase.setup, /p\s*=\s*(\d+(?:\.\d+)?)/, 'p')
  const n = mustMatchNumber(card.coreCase.setup, /n\s*=\s*(\d+)\s*件/, 'n')
  const exClaim = mustMatchNumber(card.coreCase.setup, /期望不合格数为\s*[^=]+=\s*(\d+(?:\.\d+)?)\s*件/, 'E[X]')

  assert.equal(n * p, exClaim)
  assert.equal(comb(20, 2), 190n)

  const pEq2 = binomialPmf(n, 2, p)
  const pGe2Complement = 1 - binomialPmf(n, 0, p) - binomialPmf(n, 1, p)
  const pGe2Direct = Array.from({ length: n - 1 }, (_, i) => binomialPmf(n, i + 2, p)).reduce((a, b) => a + b, 0)
  assert.ok(Math.abs(pGe2Complement - pGe2Direct) < 1e-12)

  assertMatchesRounded(pEq2 * 100, mustMatchNumber(card.coreCase.takeaway, /P\(X=2\)[\s\S]*?≈\s*(\d+(?:\.\d+)?)%/, 'P(X=2)'), 1, 'P(X=2)')
  assertMatchesRounded(pGe2Direct * 100, mustMatchNumber(card.coreCase.takeaway, /P\(X≥2\)\s*≈\s*(\d+(?:\.\d+)?)%/, 'P(X>=2)'), 1, 'P(X>=2)')
  assert.ok(pGe2Direct > 0.25, '文本称「平均约每四批就有超过一批」，P(X>=2) 须 > 25%')
})

// ==================== interval ====================

test('oracle[interval]: t_{0.025,29}, asymptotic z_{0.025}, 4x sample-size rule, and business threshold case', () => {
  const card = RICH_CARD_BY_ID.interval
  const symT = card.formula.symbols[3].scale + ' ' + card.formula.symbols[3].meaning
  const cardT29 = mustMatchNumber(symT, /t_\{0\.025,29\}\s*≈\s*(\d+(?:\.\d+)?)/, 't_{0.025,29}')
  const cardZ = mustMatchNumber(symT, /趋近\s*(\d+(?:\.\d+)?)/, 'z_{0.025}')

  const exactT29 = studentTInv(0.975, 29)
  const exactZ = standardNormalInv(0.975)
  assertMatchesRounded(exactT29, cardT29, 3, 't_{0.025,29}')
  assertMatchesRounded(exactZ, cardZ, 2, 'z_{0.025}')
  assertMatchesRounded(
    exactT29,
    mustMatchNumber(card.transferPractice.prompt, /约\s*(\d+(?:\.\d+)?)/, 'tp t_{0.025,29}'),
    3,
    '迁移练习 t_{0.025,29}',
  )
  assert.ok(Math.abs(studentTInv(0.975, 1e6) - exactZ) < 1e-4)

  // 样本量 4 倍 -> SE 与区间半宽缩至 1/2
  assert.equal(1 / Math.sqrt(4), 0.5)

  // coreCase: 0.4 分钟，95% CI [0.2, 0.6]，业务门槛 1.0 分钟
  const est = mustMatchNumber(card.coreCase.setup, /平均节省\s*(\d+(?:\.\d+)?)\s*分钟/, 'est')
  const ciMatch = card.coreCase.setup.match(/\[(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)\]/)
  assert.ok(ciMatch)
  const [lo, hi] = [Number(ciMatch[1]), Number(ciMatch[2])]
  const biz = mustMatchNumber(card.coreCase.setup, /至少节省\s*(\d+(?:\.\d+)?)\s*分钟/, 'biz')
  assert.ok(Math.abs((lo + hi) / 2 - est) < 1e-12)
  assert.ok(lo > 0, '区间完全在 0 右侧 -> 双侧 α=0.05 显著')
  assert.ok(hi < biz, '区间整体低于业务门槛')

  // pitfall: sqrt(SE1^2 + SE2^2) < SE1 + SE2
  for (const [se1, se2] of [[1, 1], [0.3, 0.9], [2.5, 4.1]]) {
    assert.ok(Math.hypot(se1, se2) < se1 + se2)
  }
})

// ==================== bootstrap ====================

test('oracle[bootstrap]: equal-tail 95% percentiles, boundary-max failure probability 1 - e^-1, and deterministic resample check', () => {
  const card = RICH_CARD_BY_ID.bootstrap
  const loP = mustMatchNumber(card.coreCase.takeaway, /取其\s*(\d+(?:\.\d+)?)%/, 'lo pct')
  const hiP = mustMatchNumber(card.coreCase.takeaway, /与\s*(\d+(?:\.\d+)?)%\s*分位点/, 'hi pct')
  const ciPct = mustMatchNumber(card.coreCase.takeaway, /即可得到\s*(\d+)%\s*置信区间/, 'ci pct')
  assert.equal(hiP - loP, ciPct)

  // transferPractice: 1 - (1 - 1/n)^n -> 1 - e^-1 ≈ 63.2%
  const limitPct = (1 - Math.exp(-1)) * 100
  const cardLimitPct = mustMatchNumber(card.transferPractice.reasoning, /≈\s*(\d+(?:\.\d+)?)%/, '1 - e^-1')
  assertMatchesRounded(limitPct, cardLimitPct, 1, '1 - e^-1')
  assert.equal(card.transferPractice.outcomeKind, 'failure')

  // 大 n 下精确公式收敛到 1 - e^-1
  const exactN40 = 1 - (1 - 1 / 40) ** 40
  const exactN10000 = 1 - (1 - 1 / 10000) ** 10000
  assert.ok(Math.abs(exactN10000 - (1 - Math.exp(-1))) < 1e-4)

  // 确定性有放回重抽样验证（n=40, B=4000），验证最大值锁定原最大值概率与精确公式接近且无法覆盖真值 θ=1
  const rng = mulberry32(20270102)
  const n = 40
  const sample = Array.from({ length: n }, () => rng() * 0.97) // 真上界 θ = 1.0
  const sampleMax = Math.max(...sample)
  const B = 4000
  let hitsMax = 0
  const bootMaxes = new Array(B)
  for (let b = 0; b < B; b++) {
    let curMax = -Infinity
    for (let i = 0; i < n; i++) {
      const v = sample[Math.floor(rng() * n)]
      if (v > curMax) curMax = v
    }
    bootMaxes[b] = curMax
    if (curMax === sampleMax) hitsMax++
  }
  const empiricalProb = hitsMax / B
  assert.ok(
    Math.abs(empiricalProb - exactN40) < 0.03,
    `自助最大值锁定概率模拟 ${empiricalProb.toFixed(4)} 应贴近解析值 ${exactN40.toFixed(4)}`,
  )
  assert.ok(quantileType7(bootMaxes, 0.975) <= sampleMax && sampleMax < 1.0, '非参数 Bootstrap 上界被锁死在原最大值')

  // 顺便校验卡片公式使用 B - 1 作为自助标准误分母
  assert.match(card.formula.expr, /\\frac\{1\}\{B\s*-\s*1\}/)
  assert.ok(sampleStd(bootMaxes) > 0)
})

// ==================== welch ====================

test('oracle[welch]: Student pooled t vs Welch-Satterthwaite SE, t, df, and two-sided p-values match card text', () => {
  const card = RICH_CARD_BY_ID.welch
  const setup = card.coreCase.setup
  const tk = card.coreCase.takeaway

  const g1 = setup.match(/甲班\s*(\d+)\s*人[^（]*（均值\s*(\d+(?:\.\d+)?)\s*分，标准差\s*(\d+(?:\.\d+)?)\s*分）/)
  const g2 = setup.match(/乙班\s*(\d+)\s*人[^（]*（均值\s*(\d+(?:\.\d+)?)\s*分，标准差\s*(\d+(?:\.\d+)?)\s*分）/)
  assert.ok(g1 && g2, '未能解析甲乙两班样本量、均值与标准差')
  const [n1, xbar1, s1] = [Number(g1[1]), Number(g1[2]), Number(g1[3])]
  const [n2, xbar2, s2] = [Number(g2[1]), Number(g2[2]), Number(g2[3])]
  assert.ok(n1 > n2 && xbar1 !== xbar2 && s1 < s2)

  // 1) 等方差合并 Student t
  const dfPooled = n1 + n2 - 2
  const sp2 = ((n1 - 1) * s1 ** 2 + (n2 - 1) * s2 ** 2) / dfPooled
  const sePooled = Math.sqrt(sp2 * (1 / n1 + 1 / n2))
  const tPooled = (xbar1 - xbar2) / sePooled
  const pPooled = studentTTwoSidedP(tPooled, dfPooled)

  assertMatchesRounded(tPooled, mustMatchNumber(tk, /得出\s*t\s*≈\s*([-\u2212]?\d+(?:\.\d+)?)/, 't pooled'), 2, 'Student t')
  assert.equal(dfPooled, mustMatchNumber(tk, /df\s*=\s*(\d+)/, 'df pooled'))
  assertMatchesRounded(pPooled, mustMatchNumber(tk, /双侧\s*p\s*≈\s*(\d+(?:\.\d+)?)/, 'p pooled'), 3, 'Student p')

  // 2) Welch–Satterthwaite
  const v1 = s1 ** 2 / n1
  const v2 = s2 ** 2 / n2
  const seWelch = Math.sqrt(v1 + v2)
  const tWelch = (xbar1 - xbar2) / seWelch
  const nu = (v1 + v2) ** 2 / (v1 ** 2 / (n1 - 1) + v2 ** 2 / (n2 - 1))
  const pWelch = studentTTwoSidedP(tWelch, nu)

  assertMatchesRounded(seWelch, mustMatchNumber(tk, /SE\s*≈\s*(\d+(?:\.\d+)?)\s*分/, 'SE welch'), 2, 'Welch SE')
  assertMatchesRounded(tWelch, mustMatchNumber(tk, /SE\s*≈[^，]+，t\s*≈\s*([-\u2212]?\d+(?:\.\d+)?)/, 't welch'), 2, 'Welch t')
  assertMatchesRounded(nu, mustMatchNumber(tk, /ν\s*≈\s*(\d+(?:\.\d+)?)/, 'nu'), 1, 'Welch ν')
  assertMatchesRounded(pWelch, mustMatchNumber(tk, /ν\s*≈[^，]+，双侧\s*p\s*≈\s*(\d+(?:\.\d+)?)/, 'p welch'), 3, 'Welch p')

  // 自由度范围约束与结论反转校验
  assert.ok(nu >= Math.min(n1, n2) - 1 && nu <= n1 + n2 - 2)
  assert.ok(pPooled < 0.05 && pWelch > 0.05, '案例核心结论：Student 假显著而 Welch 不显著')

  // transferPractice：前后测正相关 -> 独立差方差比配对方差多出 2Cov(X_前, X_后)
  assert.equal(card.transferPractice?.outcomeKind, 'worse')
  const varX = 16
  const varY = 16
  const posCov = 10
  const negCov = -10
  assert.ok(varX + varY - 2 * posCov < varX + varY, '正相关时配对差方差严格小于独立差方差（独立 Welch SE 虚高）')
  assert.ok(varX + varY - 2 * negCov > varX + varY, '负相关时配对差方差严格大于独立差方差（独立 Welch 膨胀假阳性）')
})
