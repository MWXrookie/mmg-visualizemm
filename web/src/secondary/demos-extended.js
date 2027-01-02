// 中学扩展知识卡 6 张专属交互图的纯数据与确定性计算模块（零 DOM 依赖，供 JSX 组件与单元测试复用）。

const round = (value, digits = 2) => {
  const factor = 10 ** digits
  const result = Math.round((value + Number.EPSILON) * factor) / factor
  return Object.is(result, -0) ? 0 : result
}

const clampNum = (value, min, max) => Math.max(min, Math.min(max, value))

export const formatExtNumber = (value, digits = 2) => String(round(value, digits))

// ---------- 1. quadratic-domain-extremum（初中） ----------
// 20 米篱笆靠墙围矩形花圃：宽 x 米、长 (20 - 2x) 米，面积 S(x) = x(20 - 2x) = -2(x - 5)^2 + 50。
export const QUADRATIC_FENCE = {
  totalLength: 20,
  axis: 5,
  vertexArea: 50,
  absMin: 0,
  absMax: 10,
  minStep: 0.5,
  sliderMinLow: 0.5,
  sliderMaxLow: 8.5,
  sliderMinHigh: 1.5,
  sliderMaxHigh: 9.5,
}

export const QUADRATIC_PRESETS = [
  { xMin: 1, xMax: 8 },
  { xMin: 1, xMax: 3 },
]

export function quadraticLength(x) {
  return round(QUADRATIC_FENCE.totalLength - 2 * x, 4)
}

export function quadraticArea(x) {
  return round(x * (QUADRATIC_FENCE.totalLength - 2 * x), 4)
}

const snapHalf = (val) => Math.round(val * 2) / 2

export function normalizeQuadraticRange(rawMin, rawMax, changed = 'min') {
  const { minStep, sliderMinLow, sliderMaxLow, sliderMinHigh, sliderMaxHigh } = QUADRATIC_FENCE
  let xMin = clampNum(snapHalf(Number(rawMin)), sliderMinLow, sliderMaxLow)
  let xMax = clampNum(snapHalf(Number(rawMax)), sliderMinHigh, sliderMaxHigh)
  if (xMax - xMin < minStep) {
    if (changed === 'max') {
      xMin = clampNum(snapHalf(xMax - minStep), sliderMinLow, sliderMaxLow)
      if (xMax - xMin < minStep) xMax = clampNum(snapHalf(xMin + minStep), sliderMinHigh, sliderMaxHigh)
    } else {
      xMax = clampNum(snapHalf(xMin + minStep), sliderMinHigh, sliderMaxHigh)
      if (xMax - xMin < minStep) xMin = clampNum(snapHalf(xMax - minStep), sliderMinLow, sliderMaxLow)
    }
  }
  return { xMin, xMax }
}

export function quadraticRangeReading(rawMin, rawMax) {
  const { xMin, xMax } = normalizeQuadraticRange(rawMin, rawMax)
  const { axis, vertexArea } = QUADRATIC_FENCE
  const includesAxis = xMin <= axis && axis <= xMax
  const leftArea = quadraticArea(xMin)
  const rightArea = quadraticArea(xMax)

  let bestX = axis
  let bestArea = vertexArea
  let bestKind = 'vertex'
  if (!includesAxis) {
    if (leftArea >= rightArea) {
      bestX = xMin
      bestArea = leftArea
      bestKind = Math.abs(leftArea - rightArea) < 1e-9 ? 'both' : 'left'
    } else {
      bestX = xMax
      bestArea = rightArea
      bestKind = 'right'
    }
  }

  return {
    xMin,
    xMax,
    axis,
    vertexArea,
    includesAxis,
    leftArea,
    rightArea,
    bestX,
    bestLength: quadraticLength(bestX),
    bestArea,
    bestKind,
    gapToVertex: round(vertexArea - bestArea, 2),
  }
}

// ---------- 2. linear-trend-and-residual（高中） ----------
export const RESIDUAL_POINTS = [
  { x: 1, y: 6 },
  { x: 2, y: 10 },
  { x: 3, y: 13 },
  { x: 4, y: 15 },
  { x: 5, y: 21 },
]

export const RESIDUAL_PRESETS = [
  { id: 'A', label: '首尾连线 A', k: 3.75, b: 2.25 },
  { id: 'B', label: '整体经验直线 B', k: 3.5, b: 2.5 },
]

export function residualReading(k, b, points = RESIDUAL_POINTS) {
  const slope = Number(k)
  const intercept = Number(b)
  const rows = points.map((pt, index) => {
    const yHat = round(slope * pt.x + intercept, 4)
    const e = round(pt.y - yHat, 4) // eᵢ = 实测 yᵢ − 预测 ŷᵢ
    const eSq = round(e * e, 6)
    const sign = Math.abs(e) < 1e-9 ? 'zero' : e > 0 ? 'pos' : 'neg'
    return { index, x: pt.x, y: pt.y, yHat, e, absE: round(Math.abs(e), 4), eSq, sign }
  })
  const sse = round(rows.reduce((acc, r) => acc + r.eSq, 0), 4)
  const maxAbsE = round(Math.max(...rows.map((r) => r.absE)), 4)
  const sumE = round(rows.reduce((acc, r) => acc + r.e, 0), 4)
  return { k: round(slope, 2), b: round(intercept, 2), rows, sse, maxAbsE, sumE }
}

// ---------- 3. conditional-probability-base-rate（高中） ----------
export const BASE_RATE_DEFAULT = {
  total: 1000,
  prevalencePct: 2,
  sensitivityPct: 90,
  falsePositivePct: 5,
}

export function baseRateReading({
  total = BASE_RATE_DEFAULT.total,
  prevalencePct = BASE_RATE_DEFAULT.prevalencePct,
  sensitivityPct = BASE_RATE_DEFAULT.sensitivityPct,
  falsePositivePct = BASE_RATE_DEFAULT.falsePositivePct,
} = {}) {
  const prevPct = round(clampNum(Number(prevalencePct), 0.5, 30), 1)
  const sensPct = round(clampNum(Number(sensitivityPct), 0, 100), 1)
  const fpPct = round(clampNum(Number(falsePositivePct), 1, 15), 1)

  const sick = Math.round(total * (prevPct / 100))
  const healthy = total - sick
  const tp = Math.round(sick * (sensPct / 100))
  const fn = sick - tp
  const fp = Math.round(healthy * (fpPct / 100))
  const tn = healthy - fp

  const totalPos = tp + fp
  const totalNeg = fn + tn
  const pPosGivenSick = sick > 0 ? tp / sick : 0
  const pFnGivenSick = sick > 0 ? fn / sick : 0
  const pSickGivenPos = totalPos > 0 ? tp / totalPos : 0
  const pHealthyGivenPos = totalPos > 0 ? fp / totalPos : 0

  // 精确理论条件概率（不经 1000 人整数四舍五入），用于与自然频数取整结果对照。
  const exactSick = round(total * (prevPct / 100), 2)
  const exactTp = round(sick * (sensPct / 100), 2)
  const exactFp = round(healthy * (fpPct / 100), 2)
  const exactTpRate = (prevPct / 100) * (sensPct / 100)
  const exactFpRate = (1 - prevPct / 100) * (fpPct / 100)
  const exactPosRate = exactTpRate + exactFpRate
  const exactPosGivenSick = sensPct / 100
  const exactSickGivenPos = exactPosRate > 0 ? exactTpRate / exactPosRate : 0
  const exactPosGivenSickPct = round(sensPct, 1)
  const exactSickGivenPosPct = round(exactSickGivenPos * 100, 1)
  const exactHealthyGivenPosPct = round((1 - exactSickGivenPos) * 100, 1)
  const isRoundedApprox =
    Math.abs(tp - sick * (sensPct / 100)) > 1e-6 ||
    Math.abs(fp - healthy * (fpPct / 100)) > 1e-6 ||
    Math.abs(sick - total * (prevPct / 100)) > 1e-6

  return {
    total,
    prevalencePct: prevPct,
    sensitivityPct: sensPct,
    falsePositivePct: fpPct,
    sick,
    healthy,
    tp,
    fn,
    fp,
    tn,
    totalPos,
    totalNeg,
    pPosGivenSick,
    pFnGivenSick,
    pSickGivenPos,
    pHealthyGivenPos,
    pPosGivenSickPct: round(pPosGivenSick * 100, 1),
    pSickGivenPosPct: round(pSickGivenPos * 100, 1),
    pHealthyGivenPosPct: round(pHealthyGivenPos * 100, 1),
    exactSick,
    exactTp,
    exactFp,
    exactPosGivenSick,
    exactSickGivenPos,
    exactPosGivenSickPct,
    exactSickGivenPosPct,
    exactHealthyGivenPosPct,
    isRoundedApprox,
  }
}

// ---------- 4. central-tendency-outliers（初中） ----------
export const READING_BASE_9 = [3, 4, 4, 4, 5, 5, 6, 6, 8]
export const READING_OUTLIER_DEFAULT = 25
export const READING_MIN_VAL = 1
export const READING_MAX_VAL = 30

function medianSorted(sorted) {
  const n = sorted.length
  const mid = Math.floor(n / 2)
  return n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function modesFromSorted(sorted) {
  const counts = new Map()
  let maxFreq = 0
  for (const val of sorted) {
    const next = (counts.get(val) ?? 0) + 1
    counts.set(val, next)
    if (next > maxFreq) maxFreq = next
  }
  const modes = [...counts.entries()]
    .filter(([, count]) => count === maxFreq)
    .map(([val]) => val)
    .sort((a, b) => a - b)
  return { modes, maxFreq }
}

export function centralTendencyReading(includeTenth = false, tenthValue = READING_OUTLIER_DEFAULT) {
  const x10 = clampNum(Math.round(Number(tenthValue)), READING_MIN_VAL, READING_MAX_VAL)
  const data = includeTenth ? [...READING_BASE_9, x10] : [...READING_BASE_9]
  const sorted = [...data].sort((a, b) => a - b)
  const sum = sorted.reduce((acc, v) => acc + v, 0)
  const mean = round(sum / sorted.length, 2)
  const median = round(medianSorted(sorted), 2)
  const { modes, maxFreq } = modesFromSorted(sorted)
  const belowMean = sorted.filter((v) => v < mean).length
  const aboveMean = sorted.filter((v) => v > mean).length

  return {
    includeTenth: Boolean(includeTenth),
    tenthValue: x10,
    data,
    sorted,
    n: sorted.length,
    sum,
    mean,
    median,
    modes,
    modeFreq: maxFreq,
    belowMean,
    aboveMean,
    meanMedianGap: round(mean - median, 2),
  }
}

// ---------- 5. frequency-probability-estimate（初中） ----------
// 确定性伪随机洗牌生成 3 组可复现抛硬币试验序列（1 = 正面，0 = 反面）。
// 第 1 组严格满足 n = 10 时正面 7 次（70%）、n = 500 时正面 246 次（49.2%），与卡片算例一致。
export const COIN_MAX_TRIALS = 500
export const COIN_THEORY_PCT = 50

function mulberry32(seed) {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffledBlock(length, headsCount, seed) {
  const arr = Array.from({ length }, (_, idx) => (idx < headsCount ? 1 : 0))
  const rand = mulberry32(seed)
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function buildCoinSeries(id, label, first10Heads, total500Heads, seed) {
  const head10 = shuffledBlock(10, first10Heads, seed)
  const rest490 = shuffledBlock(COIN_MAX_TRIALS - 10, total500Heads - first10Heads, seed + 97)
  const flips = [...head10, ...rest490]
  const prefixHeads = new Array(COIN_MAX_TRIALS + 1)
  prefixHeads[0] = 0
  for (let i = 0; i < COIN_MAX_TRIALS; i++) {
    prefixHeads[i + 1] = prefixHeads[i] + flips[i]
  }
  return { id, label, kind: 'example', seed, flips, prefixHeads }
}

// 真正独立的公平硬币伪随机试验序列（零终点约束），允许频率随 n 增大出现临时远离 50% 的波动。
export function buildIndependentCoinSeries(id, label, seed) {
  const rand = mulberry32(seed)
  const flips = new Array(COIN_MAX_TRIALS)
  const prefixHeads = new Array(COIN_MAX_TRIALS + 1)
  prefixHeads[0] = 0
  for (let i = 0; i < COIN_MAX_TRIALS; i++) {
    const flip = rand() < 0.5 ? 1 : 0
    flips[i] = flip
    prefixHeads[i + 1] = prefixHeads[i] + flip
  }
  return { id, label, kind: 'random', seed, flips, prefixHeads }
}

export function evaluateCoinSeries(series, n = 10) {
  const trials = clampNum(Math.round(Number(n)), 1, COIN_MAX_TRIALS)
  const heads = series.prefixHeads[trials]
  const tails = trials - heads
  const freqPct = round((heads / trials) * 100, 1)
  const diffPp = round(freqPct - COIN_THEORY_PCT, 1)
  return {
    seriesIdx: series.id,
    label: series.label,
    kind: series.kind,
    seed: series.seed,
    n: trials,
    heads,
    tails,
    freqPct,
    theoryPct: COIN_THEORY_PCT,
    diffPp,
    absDiffPp: round(Math.abs(diffPp), 1),
  }
}

export const COIN_SERIES = [
  buildCoinSeries(0, '教学示例（算例）', 7, 246, 20260401),
  buildIndependentCoinSeries(1, '随机组 #101', 101),
  buildIndependentCoinSeries(2, '随机组 #102', 102),
]

export function coinTrialReading(seriesIdx = 0, n = 10) {
  const idx = clampNum(Math.round(Number(seriesIdx)), 0, COIN_SERIES.length - 1)
  return evaluateCoinSeries(COIN_SERIES[idx], n)
}

// ---------- 6. extrapolation-boundary（高中） ----------
export const HEIGHT_MODEL = {
  slope: 6,
  intercept: 80,
  fitMin: 10,
  fitMax: 16,
  minAge: 10,
  maxAge: 30,
  adultCap: 178,
}

export const HEIGHT_OBSERVED_POINTS = [
  { t: 10, h: 140 },
  { t: 11, h: 145 },
  { t: 12, h: 152 },
  { t: 13, h: 159 },
  { t: 14, h: 165 },
  { t: 15, h: 170 },
  { t: 16, h: 175 },
]

// 教学模拟成年趋稳参考曲线（非个案 30 岁纵向实测）：13 岁 159 cm，16 岁 175 cm，成年后逐渐趋稳于 178 cm。
const HEIGHT_REF_TABLE = {
  10: 140,
  11: 145,
  12: 152,
  13: 159,
  14: 165,
  15: 170,
  16: 175,
  17: 176.5,
  18: 177.5,
  19: 177.8,
  20: 178,
}

export function heightLinear(t) {
  return round(HEIGHT_MODEL.slope * t + HEIGHT_MODEL.intercept, 2)
}

export function heightReference(t) {
  const age = clampNum(Number(t), HEIGHT_MODEL.minAge, HEIGHT_MODEL.maxAge)
  if (age >= 20) return HEIGHT_MODEL.adultCap
  const lo = Math.floor(age)
  const hi = Math.ceil(age)
  if (lo === hi) return HEIGHT_REF_TABLE[lo]
  const frac = age - lo
  return round(HEIGHT_REF_TABLE[lo] * (1 - frac) + HEIGHT_REF_TABLE[hi] * frac, 2)
}

export function heightReading(age = 13) {
  const t = clampNum(Math.round(Number(age)), HEIGHT_MODEL.minAge, HEIGHT_MODEL.maxAge)
  const linear = heightLinear(t)
  const reference = heightReference(t)
  const diff = round(linear - reference, 1)
  const isExtrapolation = t > HEIGHT_MODEL.fitMax
  return {
    age: t,
    linear,
    reference,
    diff,
    absDiff: round(Math.abs(diff), 1),
    isExtrapolation,
    zoneLabel: isExtrapolation ? '区间外推' : '区间内插',
  }
}
