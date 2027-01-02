/**
 * 大学建模实验室（新增 3 项）纯确定性 / 可复现种子数学引擎。
 * 遵循《MMG 知识卡片板块全局设计总纲》§4：可单元测试复算、随机轨迹由显式种子驱动、显式暴露失败/未收敛/病态边界。
 */

export function clamp(value, min, max) {
  const n = Number(value)
  if (Number.isNaN(n)) return min
  if (n === Infinity) return max
  if (n === -Infinity) return min
  return Math.min(max, Math.max(min, n))
}

/**
 * 计算岭回归 MSE U 形曲线的纵轴显示上限与截断状态，避免病态高方差峰值被静默拍平。
 */
export function computeRidgeMseAxisBounds(points, cap = 12) {
  let rawMax = 1.2
  if (Array.isArray(points)) {
    for (const pt of points) {
      const vals = [pt?.mseL2?.train, pt?.mseL2?.val, pt?.mseL1?.val, pt?.mseOls?.val]
      for (const v of vals) {
        if (Number.isFinite(v) && v > rawMax) rawMax = v
      }
    }
  }
  const safeCap = Number.isFinite(Number(cap)) && Number(cap) > 0 ? Number(cap) : 12
  const truncated = rawMax > safeCap
  const displayMax = truncated ? safeCap : Math.ceil(rawMax * 10) / 10
  return { rawMax, displayMax, truncated }
}

/**
 * 可复现伪随机数生成器（Mulberry32），确保马尔可夫链多组随机轨迹可按种子精确重演。
 */
export function createSeededRng(seed = 2026) {
  let a = (Math.floor(Number(seed)) || 2026) >>> 0
  return function next() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* =========================================================================
 * Lab A · 贝叶斯序贯更新与假阳性陷阱（关联卡片：bayesian）
 * ========================================================================= */

export const BAYES_PRESETS = [
  {
    id: 'screening-1pct',
    label: '1% 罕见病初筛（默认）',
    desc: '低基准率下即使灵敏度 95%、假阳性率仅 5%，首次阳性后真实患病率仍仅 16.1%。',
    prior: 0.01,
    tpr: 0.95,
    fpr: 0.05,
  },
  {
    id: 'high-risk-10pct',
    label: '10% 高危人群复筛',
    desc: '先验基准率提升至 10% 后，同样试剂下首次阳性后验显著上升至 67.9%。',
    prior: 0.1,
    tpr: 0.95,
    fpr: 0.05,
  },
  {
    id: 'rare-fault-02pct',
    label: '0.2% 罕见设备告警',
    desc: '工业传感极低故障率下，单次告警几乎全是误报，需要独立二次核验。',
    prior: 0.002,
    tpr: 0.98,
    fpr: 0.03,
  },
  {
    id: 'high-spec-confirm',
    label: '低假阳性精密复检（FPR=0.5%）',
    desc: '将假阳性率压低一个数量级后，似然比 LR+ 跃升至 190，首次阳性即可跨过 65%。',
    prior: 0.01,
    tpr: 0.95,
    fpr: 0.005,
  },
  {
    id: 'strong-wrong-prior',
    label: '强错误先验反例（p₀=0.1%, FPR=8%）',
    desc: '当先验过低且误报率偏高时，单次阳性后验仍停留在约 1.1%；若强行设 p₀=0 或 1，则任何有限证据都无法修正先验。',
    prior: 0.001,
    tpr: 0.92,
    fpr: 0.08,
  },
]

export function computeBayesUpdate(prior, tpr, fpr) {
  const p0 = clamp(prior, 0.0001, 0.9999)
  const sens = clamp(tpr, 0.01, 0.9999)
  const falsePos = clamp(fpr, 0.0001, 0.99)
  const pPos = p0 * sens + (1 - p0) * falsePos
  const pNeg = p0 * (1 - sens) + (1 - p0) * (1 - falsePos)
  const posteriorPos = pPos > 0 ? (p0 * sens) / pPos : 0
  const posteriorNeg = pNeg > 0 ? (p0 * (1 - sens)) / pNeg : 0
  const lrPos = sens / falsePos
  const lrNeg = (1 - sens) / (1 - falsePos)
  return {
    prior: p0,
    tpr: sens,
    fpr: falsePos,
    pPos,
    pNeg,
    posteriorPos,
    posteriorNeg,
    lrPos,
    lrNeg,
  }
}

export function computeBayesSequence(prior, tpr, fpr, maxPositive = 3) {
  const stepsCount = Math.max(1, Math.min(6, Math.round(maxPositive)))
  const p0 = clamp(prior, 0.0001, 0.9999)
  const sens = clamp(tpr, 0.01, 0.9999)
  const falsePos = clamp(fpr, 0.0001, 0.99)

  const positiveChain = [{ step: 0, label: '先验 p₀', posterior: p0 }]
  let current = p0
  for (let k = 1; k <= stepsCount; k++) {
    const upd = computeBayesUpdate(current, sens, falsePos)
    current = upd.posteriorPos
    positiveChain.push({
      step: k,
      label: '第 ' + k + ' 次阳性',
      posterior: current,
    })
  }

  // 对照分支：第 1 次阳性后，第 2 次独立复检为阴性
  const afterOnePos = positiveChain[1].posterior
  const afterPosThenNeg = computeBayesUpdate(afterOnePos, sens, falsePos).posteriorNeg

  return {
    positiveChain,
    afterPosThenNeg,
    lrPos: sens / falsePos,
    lrNeg: (1 - sens) / (1 - falsePos),
  }
}

/**
 * 逐批/逐步证据流（支持任意 '+' 阳性 与 '-' 阴性序列），用于逐步播放、暂停与回看。
 */
export function computeBayesEvidenceTimeline(prior, tpr, fpr, events = ['+', '+', '+']) {
  const p0 = clamp(prior, 0.0001, 0.9999)
  const sens = clamp(tpr, 0.01, 0.9999)
  const falsePos = clamp(fpr, 0.0001, 0.99)
  const list = Array.isArray(events) && events.length > 0 ? events.slice(0, 8) : ['+', '+', '+']

  const timeline = [
    {
      step: 0,
      event: null,
      label: '先验 p₀',
      priorBefore: p0,
      posterior: p0,
      lrApplied: 1,
      delta: 0,
    },
  ]

  let current = p0
  for (let i = 0; i < list.length; i++) {
    const ev = list[i] === '-' ? '-' : '+'
    const upd = computeBayesUpdate(current, sens, falsePos)
    const next = ev === '+' ? upd.posteriorPos : upd.posteriorNeg
    timeline.push({
      step: i + 1,
      event: ev,
      label: '第 ' + (i + 1) + ' 步 ' + (ev === '+' ? '阳性(+)' : '阴性(-)'),
      priorBefore: current,
      posterior: next,
      lrApplied: ev === '+' ? upd.lrPos : upd.lrNeg,
      delta: next - current,
    })
    current = next
  }

  return {
    timeline,
    lrPos: sens / falsePos,
    lrNeg: (1 - sens) / (1 - falsePos),
  }
}

/**
 * 先验 × 样本量权衡（Beta-Binomial 共轭更新对照）：
 * 比较两个不同先验（如当前先验 vs 强错误先验）在小样本与大样本下的后验均值与先验权重占比。
 */
export function computePriorSampleTradeoff(
  priorA,
  priorB,
  observedRate = 0.2,
  smallN = 8,
  largeN = 120,
  priorStrength = 12,
) {
  const pA = clamp(priorA, 0.001, 0.999)
  const pB = clamp(priorB, 0.001, 0.999)
  const obs = clamp(observedRate, 0, 1)
  const sN = Math.max(2, Math.round(smallN))
  const lN = Math.max(sN + 10, Math.round(largeN))
  const m = Math.max(2, Number(priorStrength) || 12)

  const evalCell = (priorMean, n) => {
    const k = Math.round(obs * n)
    const alpha0 = priorMean * m
    const beta0 = (1 - priorMean) * m
    const posteriorMean = (alpha0 + k) / (alpha0 + beta0 + n)
    const priorWeight = m / (m + n)
    const dataWeight = n / (m + n)
    return {
      n,
      k,
      observedRate: k / n,
      priorMean,
      posteriorMean,
      priorWeight,
      dataWeight,
      shiftFromPrior: posteriorMean - priorMean,
      gapToData: posteriorMean - k / n,
    }
  }

  const smallA = evalCell(pA, sN)
  const smallB = evalCell(pB, sN)
  const largeA = evalCell(pA, lN)
  const largeB = evalCell(pB, lN)

  return {
    priorStrength: m,
    smallN: sN,
    largeN: lN,
    observedRate: obs,
    small: { a: smallA, b: smallB, gap: Math.abs(smallA.posteriorMean - smallB.posteriorMean) },
    large: { a: largeA, b: largeB, gap: Math.abs(largeA.posteriorMean - largeB.posteriorMean) },
  }
}

export function computeNaturalFrequencies(prior, tpr, fpr, population = 1000) {
  const n = Math.max(100, Math.round(population))
  const p0 = clamp(prior, 0.0001, 0.9999)
  const sens = clamp(tpr, 0.01, 0.9999)
  const falsePos = clamp(fpr, 0.0001, 0.99)

  const sick = n * p0
  const healthy = n - sick
  const tp = sick * sens
  const fn = sick - tp
  const fp = healthy * falsePos
  const tn = healthy - fp
  const totalPos = tp + fp
  const ppv = totalPos > 0 ? tp / totalPos : 0

  // 整数点阵分配（保证四类之和精确等于 population）
  const raw = [tp, fn, fp, tn]
  const floors = raw.map((v) => Math.floor(v))
  let remainder = n - floors.reduce((a, b) => a + b, 0)
  const fracs = raw
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac)
  for (let k = 0; k < remainder; k++) {
    floors[fracs[k].i] += 1
  }

  return {
    population: n,
    sick,
    healthy,
    tp,
    fn,
    fp,
    tn,
    totalPos,
    ppv,
    counts: {
      tp: floors[0],
      fn: floors[1],
      fp: floors[2],
      tn: floors[3],
    },
  }
}

/* =========================================================================
 * Lab B · 正则化路径：L1 稀疏截断 vs L2 连续收缩（关联卡片：ridge）
 * ========================================================================= */

export const REG_TRUE_BETA = [2.2, 0.8]
const REG_NOISE_GRAD = [0.22, -0.22]

export const REG_PRESETS = [
  {
    id: 'high-collinearity',
    label: '高共线性收缩（ρ=0.85, λ=1.5）',
    desc: '特征高度相关时 OLS 系数 β₂ 被噪声推向负值，L2 平滑拉回，L1 直接截断稀疏。',
    lambda: 1.5,
    rho: 0.85,
    noiseScale: 1.0,
  },
  {
    id: 'ols-zero',
    label: '无惩罚 OLS（λ=0, ρ=0.90）',
    desc: '完全不加正则化时，两列几乎共线导致 OLS 系数剧烈放大且出现异号翻转。',
    lambda: 0,
    rho: 0.9,
    noiseScale: 1.0,
  },
  {
    id: 'ill-conditioned-explosion',
    label: '病态共线性爆炸反例（ρ=0.95, σ=2.0）',
    desc: '高共线性叠加高噪声时条件数 κ(XᵀX)=39，OLS 系数剧烈爆炸且验证 MSE 飙升；适度 L2 惩罚可立刻稳定解。',
    lambda: 0,
    rho: 0.95,
    noiseScale: 2.0,
  },
  {
    id: 'strong-l1',
    label: '强稀疏截断（λ=4.5, ρ=0.80）',
    desc: '增大惩罚强度后，L1 菱形顶点精确将弱系数压成 0，而 L2 仍保持两个非零小系数。',
    lambda: 4.5,
    rho: 0.8,
    noiseScale: 1.0,
  },
  {
    id: 'low-collinearity',
    label: '低共线性对照（ρ=0.10, λ=1.2）',
    desc: '特征近乎正交时等高线接近圆形，OLS 本身稳定，过强正则化反而引入偏差。',
    lambda: 1.2,
    rho: 0.1,
    noiseScale: 1.0,
  },
]

function softThreshold(z, threshold) {
  if (z > threshold) return z - threshold
  if (z < -threshold) return z + threshold
  return 0
}

function quadFormG(v0, v1, rho) {
  return v0 * v0 + 2 * rho * v0 * v1 + v1 * v1
}

export function computeRegularizationPoint(lambda, rho, noiseScale = 1.0) {
  const lam = clamp(lambda, 0, 10)
  const r = clamp(rho, 0, 0.95)
  const sigma = clamp(noiseScale, 0.2, 2.5)
  const [t1, t2] = REG_TRUE_BETA

  // b = G * beta_true + sigma * noise_grad
  const b1 = t1 + r * t2 + REG_NOISE_GRAD[0] * sigma
  const b2 = r * t1 + t2 + REG_NOISE_GRAD[1] * sigma

  // OLS: G^{-1} b
  const detG = 1 - r * r
  const ols1 = (b1 - r * b2) / detG
  const ols2 = (b2 - r * b1) / detG

  // 以标准样本量 N=4 归一化惩罚强度（使 λ ∈ [0, 10] 完整覆盖 欠惩罚→最优谷底→强稀疏 区间）
  const lamEff = lam / 4

  // L2 (Ridge): (G + lamEff * I)^{-1} b
  const a = 1 + lamEff
  const detRidge = a * a - r * r
  const l2_1 = (a * b1 - r * b2) / detRidge
  const l2_2 = (a * b2 - r * b1) / detRidge

  // L1 (Lasso): exact cyclic coordinate descent on 0.5*(beta - ols)^T G (beta - ols) + lamEff*(|b1|+|b2|)
  let l1_1 = ols1
  let l1_2 = ols2
  if (lamEff > 0) {
    for (let iter = 0; iter < 160; iter++) {
      const next1 = softThreshold(b1 - r * l1_2, lamEff)
      const next2 = softThreshold(b2 - r * next1, lamEff)
      if (Math.abs(next1 - l1_1) < 1e-11 && Math.abs(next2 - l1_2) < 1e-11) {
        l1_1 = next1
        l1_2 = next2
        break
      }
      l1_1 = next1
      l1_2 = next2
    }
    if (Math.abs(l1_1) < 1e-9) l1_1 = 0
    if (Math.abs(l1_2) < 1e-9) l1_2 = 0
  }

  const evalMse = (beta1, beta2) => {
    const train = 0.25 + 0.5 * quadFormG(beta1 - ols1, beta2 - ols2, r)
    const d1 = beta1 - t1
    const d2 = beta2 - t2
    // 验证集允许特征相关性轻微漂移，因此共线性引起的系数方差放大将显著拉高验证误差
    const val = 0.25 + 0.35 * quadFormG(d1, d2, r) + 0.35 * (d1 * d1 + d2 * d2)
    return { train, val }
  }

  const mseOls = evalMse(ols1, ols2)
  const mseL2 = evalMse(l2_1, l2_2)
  const mseL1 = evalMse(l1_1, l1_2)
  const conditionNumber = (1 + r) / Math.max(1e-6, 1 - r)

  // L2 理论偏差平方（无噪收缩偏差）：||(G + lamEff I)^{-1} G beta* - beta*||^2
  const bClean1 = t1 + r * t2
  const bClean2 = r * t1 + t2
  const l2Mean1 = (a * bClean1 - r * bClean2) / detRidge
  const l2Mean2 = (a * bClean2 - r * bClean1) / detRidge
  const biasSqL2 = (l2Mean1 - t1) ** 2 + (l2Mean2 - t2) ** 2
  const varProxyL2 = (l2_1 - l2Mean1) ** 2 + (l2_2 - l2Mean2) ** 2
  const olsErrSq = (ols1 - t1) ** 2 + (ols2 - t2) ** 2

  return {
    lambda: lam,
    rho: r,
    noiseScale: sigma,
    conditionNumber,
    ols: [ols1, ols2],
    l2: [l2_1, l2_2],
    l1: [l1_1, l1_2],
    l1Norm: Math.abs(l1_1) + Math.abs(l1_2),
    l2Norm: Math.hypot(l2_1, l2_2),
    mseOls,
    mseL2,
    mseL1,
    biasSqL2,
    varProxyL2,
    olsErrSq,
    olsExploded: ols2 < 0 || olsErrSq > 4.0,
    l1ZeroCount: (l1_1 === 0 ? 1 : 0) + (l1_2 === 0 ? 1 : 0),
  }
}

export function computeRegularizationPath(rho, maxLambda = 10, steps = 50, noiseScale = 1.0) {
  const r = clamp(rho, 0, 0.95)
  const sigma = clamp(noiseScale, 0.2, 2.5)
  const count = Math.max(10, Math.min(120, Math.round(steps)))
  const points = []
  let bestL2 = { lambda: 0, val: Infinity }
  let bestL1 = { lambda: 0, val: Infinity }

  for (let i = 0; i <= count; i++) {
    const lam = (maxLambda * i) / count
    const pt = computeRegularizationPoint(lam, r, sigma)
    points.push(pt)
    if (pt.mseL2.val < bestL2.val) bestL2 = { lambda: lam, val: pt.mseL2.val }
    if (pt.mseL1.val < bestL1.val) bestL1 = { lambda: lam, val: pt.mseL1.val }
  }

  return { points, bestL2, bestL1 }
}

export function computeContourEllipse(ols, rho, levelC, samples = 72) {
  const r = clamp(rho, 0, 0.95)
  const c = Math.max(0.05, Number(levelC) || 0.5)
  const rMajor = c / Math.sqrt(1 - r)
  const rMinor = c / Math.sqrt(1 + r)
  const invSqrt2 = Math.SQRT1_2
  const pts = []
  for (let i = 0; i <= samples; i++) {
    const theta = (2 * Math.PI * i) / samples
    const a = rMinor * Math.cos(theta)
    const b = rMajor * Math.sin(theta)
    // u1 = (1, 1)/sqrt(2), u2 = (1, -1)/sqrt(2)
    const x = ols[0] + (a + b) * invSqrt2
    const y = ols[1] + (a - b) * invSqrt2
    pts.push([x, y])
  }
  return pts
}

/* =========================================================================
 * Lab C · 马尔可夫链转移矩阵与稳态演化（关联卡片：markov-chain）
 * ========================================================================= */

export const MARKOV_STATES = [
  { id: 'high', label: '高活跃', short: 'S₁', colorVar: 'var(--u-teal)' },
  { id: 'low', label: '低活跃', short: 'S₂', colorVar: 'var(--u-amber)' },
  { id: 'churn', label: '流失', short: 'S₃', colorVar: 'var(--xl-slate)' },
]

export const MARKOV_INIT_DISTRIBUTIONS = [
  { id: 'all-high', label: '全部从高活跃出发 [1, 0, 0]', pi0: [1, 0, 0] },
  { id: 'all-low', label: '全部从低活跃出发 [0, 1, 0]', pi0: [0, 1, 0] },
  { id: 'balanced', label: '均衡起步 [0.34, 0.33, 0.33]', pi0: [0.34, 0.33, 0.33] },
  { id: 'mostly-churn', label: '高流失起步 [0.10, 0.20, 0.70]', pi0: [0.1, 0.2, 0.7] },
]

export const MARKOV_PRESETS = [
  {
    id: 'ergodic-steady',
    label: '遍历收敛稳态',
    desc: '各状态两两可达且非周期，无论初始分布如何，长期都会收敛到同一唯一稳态 π*。',
    initId: 'all-high',
    compareInit: false,
    matrix: [
      [0.72, 0.22, 0.06],
      [0.3, 0.5, 0.2],
      [0.08, 0.22, 0.7],
    ],
  },
  {
    id: 'absorbing-churn',
    label: '含吸收态全流失',
    desc: '流失态自保持率 P(S₃→S₃) = 1.00（只进不出），最终 100% 群体被吸收到流失态。',
    initId: 'all-high',
    compareInit: false,
    matrix: [
      [0.75, 0.2, 0.05],
      [0.2, 0.55, 0.25],
      [0, 0, 1],
    ],
  },
  {
    id: 'init-independence',
    label: '初始分布无关性验证',
    desc: '同一遍历转移矩阵下，同时叠加「100% 高活跃起步」与「70% 流失起步」两条演化曲线，观察二者汇合。',
    initId: 'all-high',
    compareInit: true,
    matrix: [
      [0.65, 0.25, 0.1],
      [0.35, 0.45, 0.2],
      [0.15, 0.25, 0.6],
    ],
  },
  {
    id: 'periodic-oscillation',
    label: '周期振荡反例（不收敛）',
    desc: '确定性三状态循环 S₁→S₂→S₃→S₁（周期 d=3），从单一状态出发时分布永不收敛到固定点，展示非遍历链的极限失效情形。',
    initId: 'all-high',
    compareInit: false,
    matrix: [
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 0],
    ],
  },
]

export function normalizeRow(row) {
  const safe = [0, 1, 2].map((i) => Math.max(0, Number(row?.[i]) || 0))
  const sum = safe[0] + safe[1] + safe[2]
  if (sum <= 1e-12) return [1, 0, 0]
  return [safe[0] / sum, safe[1] / sum, safe[2] / sum]
}

export function normalizeMatrix(matrix) {
  return [0, 1, 2].map((r) => normalizeRow(matrix?.[r]))
}

/**
 * 调整行内指定列概率后，按比例自动归一化该行其余两列，严格保证行随机（每行和 = 1）。
 */
export function updateRowTransition(row, colIndex, nextVal) {
  const v = clamp(nextVal, 0, 1)
  const current = normalizeRow(row)
  const others = [0, 1, 2].filter((i) => i !== colIndex)
  const rem = 1 - v
  const otherSum = current[others[0]] + current[others[1]]
  const next = [0, 0, 0]
  next[colIndex] = v
  if (otherSum <= 1e-12) {
    next[others[0]] = rem / 2
    next[others[1]] = rem / 2
  } else {
    next[others[0]] = (current[others[0]] / otherSum) * rem
    next[others[1]] = (current[others[1]] / otherSum) * rem
  }
  return normalizeRow(next)
}

export function stepDistribution(pi, matrix) {
  const P = normalizeMatrix(matrix)
  const p = normalizeRow(pi)
  const next = [0, 0, 0]
  for (let j = 0; j < 3; j++) {
    next[j] = p[0] * P[0][j] + p[1] * P[1][j] + p[2] * P[2][j]
  }
  return normalizeRow(next)
}

export function simulateMarkov(pi0, matrix, steps = 25) {
  const P = normalizeMatrix(matrix)
  const totalSteps = Math.max(1, Math.min(80, Math.round(steps)))
  const history = [normalizeRow(pi0)]
  for (let t = 1; t <= totalSteps; t++) {
    history.push(stepDistribution(history[t - 1], P))
  }
  return history
}

function sampleFromRow(probs, u) {
  if (u < probs[0]) return 0
  if (u < probs[0] + probs[1]) return 1
  return 2
}

/**
 * 可复现的多组随机轨迹模拟：清晰区分单次抽样轨迹、多组经验频率、理论分布 π^(t) 与平稳分布 π*。
 */
export function simulateMarkovTrajectories(pi0, matrix, steps = 25, numTrajectories = 30, seed = 2026) {
  const P = normalizeMatrix(matrix)
  const init = normalizeRow(pi0)
  const totalSteps = Math.max(1, Math.min(80, Math.round(steps)))
  const nTraj = Math.max(5, Math.min(200, Math.round(numTrajectories)))
  const cleanSeed = (Math.floor(Number(seed)) || 2026) >>> 0
  const rng = createSeededRng(cleanSeed)

  const countsAtStep = Array.from({ length: totalSteps + 1 }, () => [0, 0, 0])
  const samplePaths = []

  for (let k = 0; k < nTraj; k++) {
    const path = new Array(totalSteps + 1)
    let state = sampleFromRow(init, rng())
    path[0] = state
    countsAtStep[0][state] += 1
    for (let t = 1; t <= totalSteps; t++) {
      state = sampleFromRow(P[state], rng())
      path[t] = state
      countsAtStep[t][state] += 1
    }
    if (k < 5) samplePaths.push(path)
  }

  const empiricalHistory = countsAtStep.map((c) => [c[0] / nTraj, c[1] / nTraj, c[2] / nTraj])
  const theoreticalHistory = simulateMarkov(init, P, totalSteps)
  const steady = computeSteadyState(P)

  const l1GapToTheory = empiricalHistory.map((emp, t) => {
    const th = theoreticalHistory[t]
    return Math.abs(emp[0] - th[0]) + Math.abs(emp[1] - th[1]) + Math.abs(emp[2] - th[2])
  })

  const l1GapToSteady = theoreticalHistory.map((th) => {
    if (!steady.converged) return null
    const st = steady.steadyState
    return Math.abs(th[0] - st[0]) + Math.abs(th[1] - st[1]) + Math.abs(th[2] - st[2])
  })

  return {
    seed: cleanSeed,
    numTrajectories: nTraj,
    steps: totalSteps,
    samplePaths,
    empiricalHistory,
    theoreticalHistory,
    l1GapToTheory,
    l1GapToSteady,
    steady,
  }
}

function solveStationary3x3(P) {
  let best = null
  let bestResidual = Infinity
  for (let replaced = 0; replaced < 3; replaced++) {
    // (P^T - I) π = 0，其中一行替换为归一化条件 Σ π_i = 1
    const M = []
    for (let j = 0; j < 3; j++) {
      if (j === replaced) {
        M.push([1, 1, 1, 1])
        continue
      }
      const row = [0, 1, 2].map((i) => {
        if (i !== j) return P[i][j]
        let leaving = 0
        for (let k = 0; k < 3; k++) if (k !== i) leaving += P[i][k]
        return -leaving
      })
      row.push(0)
      M.push(row)
    }

    // 按行缩放，避免慢混合链中极小转移概率导致数值不稳定
    for (const row of M) {
      const scale = Math.max(...row.map(Math.abs))
      if (scale > 0) for (let c = 0; c < 4; c++) row[c] /= scale
    }

    let singular = false
    for (let col = 0; col < 3; col++) {
      let pivot = col
      for (let r = col + 1; r < 3; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r
      }
      if (!(Math.abs(M[pivot][col]) > 0)) {
        singular = true
        break
      }
      ;[M[col], M[pivot]] = [M[pivot], M[col]]
      for (let r = col + 1; r < 3; r++) {
        const factor = M[r][col] / M[col][col]
        for (let c = col; c < 4; c++) M[r][c] -= factor * M[col][c]
      }
    }
    if (singular) continue

    const x = [0, 0, 0]
    for (let r = 2; r >= 0; r--) {
      let v = M[r][3]
      for (let c = r + 1; c < 3; c++) v -= M[r][c] * x[c]
      x[r] = v / M[r][r]
    }
    if (!x.every(Number.isFinite) || x.some((v) => v < -1e-10)) continue
    const clean = x.map((v) => Math.max(0, v))
    const sum = clean[0] + clean[1] + clean[2]
    if (!(sum > 0)) continue
    const pi = clean.map((v) => v / sum)

    let residual = Math.abs(sum - 1)
    for (let j = 0; j < 3; j++) {
      let flow = 0
      let scale = 0
      for (let i = 0; i < 3; i++) {
        if (i !== j) {
          flow += pi[i] * P[i][j] - pi[j] * P[j][i]
          scale += P[i][j] + P[j][i]
        }
      }
      residual += Math.abs(flow) / (scale || 1)
    }
    if (residual < bestResidual) {
      best = pi
      bestResidual = residual
    }
  }
  return best
}

export function computeSteadyState(matrix, maxIter = 400, tol = 1e-6) {
  const P = normalizeMatrix(matrix)
  const safeMaxIter = Math.max(1, Math.min(5000, Math.round(clamp(maxIter, 1, 5000))))
  const safeTol = clamp(tol, 1e-12, 1e-1)
  const absorbingStates = []
  for (let i = 0; i < 3; i++) {
    if (Math.abs(P[i][i] - 1) <= 1e-12) absorbingStates.push(i)
  }

  const l1 = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
  const exact = absorbingStates.length === 0 ? solveStationary3x3(P) : null
  const trajectories = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((pi) => ({
    pi,
    convergedAt: null,
    lastDiff: Infinity,
    prevDiff: Infinity,
    decreasingStreak: 0,
  }))

  for (let t = 1; t <= safeMaxIter; t++) {
    for (const tr of trajectories) {
      const cur = tr.pi
      const next = [0, 1, 2].map((j) => cur[0] * P[0][j] + cur[1] * P[1][j] + cur[2] * P[2][j])
      const diff = l1(next, cur)
      tr.decreasingStreak = diff < tr.prevDiff ? tr.decreasingStreak + 1 : 0
      tr.prevDiff = diff
      tr.lastDiff = diff
      tr.pi = next
    }
    for (let i = 0; i < 3; i++) {
      const tr = trajectories[i]
      if (tr.convergedAt !== null) continue
      // 多个吸收态时，各初值可收敛到不同极限；其余情况要求三条轨迹两两汇合
      const done = absorbingStates.length > 1
        ? tr.lastDiff < safeTol
        : trajectories.every((other, j) => i === j || l1(tr.pi, other.pi) < safeTol)
      if (done) tr.convergedAt = t
    }
    if (trajectories.every((tr) => tr.convergedAt !== null)) break
  }

  const [from0, from1, from2] = trajectories
  const maxGap = Math.max(l1(from0.pi, from1.pi), l1(from0.pi, from2.pi), l1(from1.pi, from2.pi))
  const converged = from0.convergedAt !== null && from1.convergedAt !== null && from2.convergedAt !== null
  const slowMixing =
    !converged &&
    trajectories.some((tr) => tr.decreasingStreak >= Math.min(5, safeMaxIter) && tr.lastDiff < 0.1)
  const isInitialIndependent = converged && maxGap < safeTol

  return {
    steadyState: exact || from0.pi,
    converged,
    slowMixing,
    maxInitialGap: maxGap,
    finalStepDiff: from0.lastDiff,
    stepsToConverge: converged
      ? Math.max(from0.convergedAt, from1.convergedAt, from2.convergedAt)
      : safeMaxIter,
    isInitialIndependent,
    absorbingStates,
  }
}
