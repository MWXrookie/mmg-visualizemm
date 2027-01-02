/* =========================================================================
 * 第四批 P1 深度建模实验室纯数学与仿真内核（零外部依赖、完全确定性可复现）
 * 覆盖：
 *   1. integer-programming   —— 二维 LP 松弛、四舍五入陷阱审计与分支定界树
 *   2. differential-equation —— SIR 动力学显式欧拉 vs RK4 数值积分与步长灵敏度
 *   3. discrete-events       —— 两阶段串联服务台事件驱动仿真、守恒校验与多组稳定性
 *   4. decision-tree         —— 二维轴平行 CART/ID3 分裂、过拟合剪枝与斜边界反例
 * ========================================================================= */

export function createSeededRng(seed) {
  let a = (Math.floor(Number(seed)) || 1) >>> 0
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function roundTo(v, digits = 3) {
  if (!Number.isFinite(v)) return v
  const m = Math.pow(10, digits)
  return Math.round(v * m) / m
}

function summarizeNumbers(values) {
  if (!values.length) {
    return { mean: 0, sd: 0, min: 0, p50: 0, p90: 0, max: 0 }
  }
  const sorted = [...values].sort((a, b) => a - b)
  const n = sorted.length
  const mean = sorted.reduce((s, v) => s + v, 0) / n
  const variance = sorted.reduce((s, v) => s + (v - mean) * (v - mean), 0) / n
  const pick = (q) => sorted[Math.min(n - 1, Math.max(0, Math.floor(q * (n - 1))))]
  return {
    mean,
    sd: Math.sqrt(variance),
    min: sorted[0],
    p50: pick(0.5),
    p90: pick(0.9),
    max: sorted[n - 1],
  }
}

/* =========================================================================
 * 1. integer-programming：二维整数规划分支定界与直接取整陷阱
 * ========================================================================= */

export const IP_PRESETS = [
  {
    id: 'card-core-rounding',
    label: '卡片同源：产品排产 (8/3, 8/3)',
    note: '与知识卡片同源案例：max 3x₁ + 2x₂，受限于 2x₁ + x₂ ≤ 8 与 x₁ + 2x₂ ≤ 8。连续松弛解 (8/3, 8/3) ≈ (2.67, 2.67) 上界 13.33，直接四舍五入得 (3, 3) 立刻违约（9 > 8）；按 x₁ ≤ 2 与 x₁ ≥ 3 分支即锁死全局整数最优 (3, 2) = 13。',
    c1: 3,
    c2: 2,
    b1: 8,
    b2: 8,
    a11: 2,
    a12: 1,
    a21: 1,
    a22: 2,
    xMax: 5,
    yMax: 5,
  },
  {
    id: 'infeasible-rounding',
    label: '经典取整不可行反例',
    note: 'LP 最优解 (2.8, 2.8) 四舍五入得 (3, 3) 直接违约；连周围 4 个邻近格点都不是全局最优，真正整数最优在 (1, 4)。',
    c1: 5,
    c2: 6,
    b1: 14,
    b2: 14,
    a11: 2,
    a12: 3,
    a21: 3,
    a22: 2,
    xMax: 6,
    yMax: 6,
  },
  {
    id: 'suboptimal-rounding',
    label: '窄楔形次优取整反例',
    note: '狭长可行域下向下取整虽然可行，但离真实整数最优解差距显著，分支定界可沿着窄缝找到更优格点。',
    c1: 2,
    c2: 9,
    b1: 13,
    b2: 19,
    a11: 1,
    a12: 4,
    a21: 4,
    a22: 1,
    xMax: 6,
    yMax: 6,
  },
  {
    id: 'production-mix',
    label: '设备排产整数配比',
    note: '两类机型共用工时与原料上限，调目标收益或资源右端项观察分支定界树结构与旧分支失效。',
    c1: 7,
    c2: 5,
    b1: 17,
    b2: 15,
    a11: 3,
    a12: 2,
    a21: 2,
    a22: 3,
    xMax: 6,
    yMax: 6,
  },
]

export function buildIpConstraints(params, boxBounds = null) {
  const xMin = boxBounds ? boxBounds.xMin : 0
  const xMax = boxBounds ? boxBounds.xMax : (params.xMax ?? 6)
  const yMin = boxBounds ? boxBounds.yMin : 0
  const yMax = boxBounds ? boxBounds.yMax : (params.yMax ?? 6)
  return [
    { a: params.a11, b: params.a12, rhs: params.b1, label: '约束 1' },
    { a: params.a21, b: params.a22, rhs: params.b2, label: '约束 2' },
    { a: -1, b: 0, rhs: -xMin, label: 'x₁ ≥ ' + xMin },
    { a: 1, b: 0, rhs: xMax, label: 'x₁ ≤ ' + xMax },
    { a: 0, b: -1, rhs: -yMin, label: 'x₂ ≥ ' + yMin },
    { a: 0, b: 1, rhs: yMax, label: 'x₂ ≤ ' + yMax },
  ]
}

export function isPointFeasible2D(x1, x2, constraints, eps = 1e-8) {
  for (const c of constraints) {
    if (c.a * x1 + c.b * x2 > c.rhs + eps) return false
  }
  return true
}

function infeasibleLp() {
  return { feasible: false, x1: null, x2: null, obj: null, polygon: [] }
}

export function solveLP2D(c1, c2, constraints) {
  const eps = 1e-8
  const rawPts = []
  for (let i = 0; i < constraints.length; i++) {
    for (let j = i + 1; j < constraints.length; j++) {
      const p = constraints[i]
      const q = constraints[j]
      const det = p.a * q.b - q.a * p.b
      if (Math.abs(det) < 1e-10) continue
      const x1 = (p.rhs * q.b - q.rhs * p.b) / det
      const x2 = (p.a * q.rhs - q.a * p.rhs) / det
      if (isPointFeasible2D(x1, x2, constraints, eps)) {
        rawPts.push({ x1, x2 })
      }
    }
  }
  const unique = []
  for (const pt of rawPts) {
    const dup = unique.some((u) => Math.hypot(u.x1 - pt.x1, u.x2 - pt.x2) < 1e-6)
    if (!dup) unique.push(pt)
  }
  if (unique.length === 0) {
    return infeasibleLp()
  }
  const cx = unique.reduce((s, p) => s + p.x1, 0) / unique.length
  const cy = unique.reduce((s, p) => s + p.x2, 0) / unique.length
  const polygon = [...unique].sort(
    (a, b) => Math.atan2(a.x2 - cy, a.x1 - cx) - Math.atan2(b.x2 - cy, b.x1 - cx),
  )

  let best = polygon[0]
  let bestObj = c1 * best.x1 + c2 * best.x2
  for (let i = 1; i < polygon.length; i++) {
    const val = c1 * polygon[i].x1 + c2 * polygon[i].x2
    if (val > bestObj + 1e-9 || (Math.abs(val - bestObj) <= 1e-9 && polygon[i].x1 < best.x1)) {
      best = polygon[i]
      bestObj = val
    }
  }
  const cleanX1 = Math.abs(best.x1 - Math.round(best.x1)) < 1e-7 ? Math.round(best.x1) : best.x1
  const cleanX2 = Math.abs(best.x2 - Math.round(best.x2)) < 1e-7 ? Math.round(best.x2) : best.x2
  return {
    feasible: true,
    x1: cleanX1,
    x2: cleanX2,
    obj: c1 * cleanX1 + c2 * cleanX2,
    polygon,
  }
}

export function enumerateIntegerPoints2D(params) {
  const constraints = buildIpConstraints(params)
  const xMax = Math.floor(params.xMax ?? 6)
  const yMax = Math.floor(params.yMax ?? 6)
  const pts = []
  for (let x1 = 0; x1 <= xMax; x1++) {
    for (let x2 = 0; x2 <= yMax; x2++) {
      const feasible = isPointFeasible2D(x1, x2, constraints)
      pts.push({
        x1,
        x2,
        feasible,
        obj: params.c1 * x1 + params.c2 * x2,
      })
    }
  }
  return pts
}

export function solveBranchAndBound2D(params, maxNodes = 45) {
  const rootBounds = { xMin: 0, xMax: params.xMax ?? 6, yMin: 0, yMax: params.yMax ?? 6 }
  const rootConstraints = buildIpConstraints(params, rootBounds)
  const rootLp = solveLP2D(params.c1, params.c2, rootConstraints)
  const lattice = enumerateIntegerPoints2D(params)

  const nodes = []
  let nextId = 1
  const queue = [
    {
      id: nextId++,
      parentId: null,
      depth: 0,
      branchRule: '根节点（LP 松弛）',
      bounds: rootBounds,
      lp: rootLp,
    },
  ]

  let incumbent = null
  let stepIndex = 0

  while (queue.length > 0 && nodes.length < maxNodes) {
    // Best-bound-first with deterministic tie-breaking on node id
    queue.sort((a, b) => {
      const oa = a.lp.feasible ? a.lp.obj : -Infinity
      const ob = b.lp.feasible ? b.lp.obj : -Infinity
      if (Math.abs(ob - oa) > 1e-9) return ob - oa
      return a.id - b.id
    })
    const cur = queue.shift()
    const isIntX1 = cur.lp.feasible && Math.abs(cur.lp.x1 - Math.round(cur.lp.x1)) < 1e-6
    const isIntX2 = cur.lp.feasible && Math.abs(cur.lp.x2 - Math.round(cur.lp.x2)) < 1e-6

    let status = 'branched'
    let reason = ''
    let branchVar = null
    let branchVal = null

    if (!cur.lp.feasible) {
      status = 'pruned-infeasible'
      reason = '子问题无可行解，直接剪枝'
    } else if (incumbent && cur.lp.obj <= incumbent.obj + 1e-7) {
      status = 'pruned-bound'
      reason = '上界 ' + roundTo(cur.lp.obj, 2) + ' ≤ 当前下界 ' + roundTo(incumbent.obj, 2) + '，界限剪枝'
    } else if (isIntX1 && isIntX2) {
      const ix1 = Math.round(cur.lp.x1)
      const ix2 = Math.round(cur.lp.x2)
      const iobj = params.c1 * ix1 + params.c2 * ix2
      if (!incumbent || iobj > incumbent.obj + 1e-7) {
        incumbent = { x1: ix1, x2: ix2, obj: iobj, nodeId: cur.id }
        status = 'integer-incumbent'
        reason = '得到更优整数解 (' + ix1 + ', ' + ix2 + ')，更新下界为 ' + roundTo(iobj, 2)
      } else {
        status = 'integer-dominated'
        reason = '整数解 (' + ix1 + ', ' + ix2 + ') 未超过当前下界'
      }
    } else {
      // Branch on the most fractional variable (closest to 0.5)
      const frac1 = Math.abs(cur.lp.x1 - Math.round(cur.lp.x1))
      const frac2 = Math.abs(cur.lp.x2 - Math.round(cur.lp.x2))
      const chooseX1 = !isIntX1 && (isIntX2 || frac1 >= frac2 - 1e-9)
      if (chooseX1) {
        branchVar = 'x1'
        branchVal = cur.lp.x1
        const fl = Math.floor(cur.lp.x1)
        const cl = Math.ceil(cur.lp.x1)
        const leftBounds = { ...cur.bounds, xMax: Math.min(cur.bounds.xMax, fl) }
        const rightBounds = { ...cur.bounds, xMin: Math.max(cur.bounds.xMin, cl) }
        const leftLp =
          leftBounds.xMin <= leftBounds.xMax
            ? solveLP2D(params.c1, params.c2, buildIpConstraints(params, leftBounds))
            : infeasibleLp()
        const rightLp =
          rightBounds.xMin <= rightBounds.xMax
            ? solveLP2D(params.c1, params.c2, buildIpConstraints(params, rightBounds))
            : infeasibleLp()
        queue.push({
          id: nextId++,
          parentId: cur.id,
          depth: cur.depth + 1,
          branchRule: 'x₁ ≤ ' + fl,
          bounds: leftBounds,
          lp: leftLp,
        })
        queue.push({
          id: nextId++,
          parentId: cur.id,
          depth: cur.depth + 1,
          branchRule: 'x₁ ≥ ' + cl,
          bounds: rightBounds,
          lp: rightLp,
        })
        reason = 'x₁ = ' + roundTo(cur.lp.x1, 2) + ' 非整数，分支为 x₁ ≤ ' + fl + ' 与 x₁ ≥ ' + cl
      } else {
        branchVar = 'x2'
        branchVal = cur.lp.x2
        const fl = Math.floor(cur.lp.x2)
        const cl = Math.ceil(cur.lp.x2)
        const leftBounds = { ...cur.bounds, yMax: Math.min(cur.bounds.yMax, fl) }
        const rightBounds = { ...cur.bounds, yMin: Math.max(cur.bounds.yMin, cl) }
        const leftLp =
          leftBounds.yMin <= leftBounds.yMax
            ? solveLP2D(params.c1, params.c2, buildIpConstraints(params, leftBounds))
            : infeasibleLp()
        const rightLp =
          rightBounds.yMin <= rightBounds.yMax
            ? solveLP2D(params.c1, params.c2, buildIpConstraints(params, rightBounds))
            : infeasibleLp()
        queue.push({
          id: nextId++,
          parentId: cur.id,
          depth: cur.depth + 1,
          branchRule: 'x₂ ≤ ' + fl,
          bounds: leftBounds,
          lp: leftLp,
        })
        queue.push({
          id: nextId++,
          parentId: cur.id,
          depth: cur.depth + 1,
          branchRule: 'x₂ ≥ ' + cl,
          bounds: rightBounds,
          lp: rightLp,
        })
        reason = 'x₂ = ' + roundTo(cur.lp.x2, 2) + ' 非整数，分支为 x₂ ≤ ' + fl + ' 与 x₂ ≥ ' + cl
      }
    }

    const openUpperBound = queue.reduce(
      (mx, q) => (q.lp.feasible && q.lp.obj > mx ? q.lp.obj : mx),
      incumbent ? incumbent.obj : -Infinity,
    )

    nodes.push({
      ...cur,
      stepIndex: stepIndex++,
      status,
      reason,
      branchVar,
      branchVal,
      incumbentAfter: incumbent ? { ...incumbent } : null,
      globalUBAfter: openUpperBound,
    })
  }

  // Rounding trap audit around root LP optimum
  let roundingAudit = null
  if (rootLp.feasible) {
    const rx1 = Math.round(rootLp.x1)
    const rx2 = Math.round(rootLp.x2)
    const nearestFeasible = isPointFeasible2D(rx1, rx2, rootConstraints)
    const nearestObj = params.c1 * rx1 + params.c2 * rx2

    const fl1 = Math.floor(rootLp.x1)
    const cl1 = Math.ceil(rootLp.x1)
    const fl2 = Math.floor(rootLp.x2)
    const cl2 = Math.ceil(rootLp.x2)
    const cornerKeys = new Set()
    const corners = []
    for (const cx of [fl1, cl1]) {
      for (const cy of [fl2, cl2]) {
        const key = cx + ',' + cy
        if (cornerKeys.has(key)) continue
        cornerKeys.add(key)
        const feas = isPointFeasible2D(cx, cy, rootConstraints)
        corners.push({
          x1: cx,
          x2: cy,
          feasible: feas,
          obj: params.c1 * cx + params.c2 * cy,
          isNearest: cx === rx1 && cy === rx2,
        })
      }
    }
    const feasibleCorners = corners.filter((c) => c.feasible)
    const bestCorner = feasibleCorners.length
      ? feasibleCorners.reduce((a, b) => (b.obj > a.obj ? b : a))
      : null

    let trapType = 'exact'
    if (!nearestFeasible) {
      trapType = 'infeasible-nearest'
    } else if (incumbent && nearestObj < incumbent.obj - 1e-7) {
      trapType = 'suboptimal-nearest'
    }
    const bestCornerMissesOpt = Boolean(incumbent && (!bestCorner || bestCorner.obj < incumbent.obj - 1e-7))

    roundingAudit = {
      nearest: { x1: rx1, x2: rx2, feasible: nearestFeasible, obj: nearestObj },
      corners,
      bestCorner,
      trapType,
      bestCornerMissesOpt,
      integralityGap: incumbent ? rootLp.obj - incumbent.obj : NaN,
    }
  }

  return {
    rootLp,
    incumbent,
    nodes,
    lattice,
    roundingAudit,
    prunedCount: nodes.filter((n) => n.status === 'pruned-infeasible' || n.status === 'pruned-bound').length,
  }
}

/* =========================================================================
 * 2. differential-equation：SIR 动力学显式欧拉 vs RK4 与步长灵敏度
 * ========================================================================= */

export const SIR_PRESETS = [
  {
    id: 'campus-flu-uncontrolled',
    label: '卡片同源：校园流感不干预（R₀=2.4）',
    note: '与知识卡片同源案例：10,000 人校园初始 10 例流感（平均病程 5 天，γ=0.2 天⁻¹）。不干预时 β=0.48（R₀=2.4），感染人数在第 26 天前后冲上约 2,190 人高峰；调大 Δt 可对照显式欧拉过冲失真。',
    N: 10000,
    I0: 10,
    R0Init: 0,
    beta: 0.48,
    gamma: 0.2,
    dt: 1.0,
    horizon: 60,
  },
  {
    id: 'campus-flu-isolated',
    label: '卡片同源：隔离干预（R₀=0.85）',
    note: '与知识卡片同源对照：通过早筛与隔离把 β 压至 0.17 天⁻¹（R₀=0.85 < 1），感染曲线从第 1 天起便单调衰减，无高峰爆发。',
    N: 10000,
    I0: 10,
    R0Init: 0,
    beta: 0.17,
    gamma: 0.2,
    dt: 1.0,
    horizon: 45,
  },
  {
    id: 'euler-blowup',
    label: '大步长显式欧拉崩溃反例',
    note: '高传染率 (β=0.75, γ=0.15, R₀=5.0) 下若步长 Δt=3.5 天，显式欧拉单步过冲导致易感人数 S 跌破 0，而 RK4 保持非负与守恒。',
    N: 1000,
    I0: 25,
    R0Init: 0,
    beta: 0.75,
    gamma: 0.15,
    dt: 3.5,
    horizon: 42,
  },
  {
    id: 'standard-wave',
    label: '标准传播波峰（R₀=3.0）',
    note: '经典单峰传播曲线，逐步加大步长 Δt 可观察显式欧拉峰值高估、相位偏移与守恒误差。',
    N: 1000,
    I0: 15,
    R0Init: 0,
    beta: 0.45,
    gamma: 0.15,
    dt: 1.5,
    horizon: 60,
  },
  {
    id: 'subcritical-decay',
    label: '低于阈值消退（R₀=0.75）',
    note: '当 β < γ（R₀ < 1）时感染人数单调衰减不会形成传播波峰；但若步长过大仍会出现数值振荡。',
    N: 1000,
    I0: 80,
    R0Init: 0,
    beta: 0.15,
    gamma: 0.2,
    dt: 1.0,
    horizon: 45,
  },
]

const MAX_SIR_STEPS = 20000

function sirDeriv(S, I, R, beta, gamma, N) {
  if (!(N > 0) || !Number.isFinite(N)) {
    return { dS: 0, dI: 0, dR: 0 }
  }
  const inf = (beta * S * I) / N
  const rec = gamma * I
  return {
    dS: -inf,
    dI: inf - rec,
    dR: rec,
  }
}

function sanitizeSirParams(params = {}, minStep = 0.02, defaultDt = 1.0) {
  const src = params && typeof params === 'object' ? params : {}
  const rawN = Number(src.N)
  const N = Number.isFinite(rawN) && rawN >= 1 ? rawN : 1000

  const rawHorizon = Number(src.horizon)
  const horizon = Number.isFinite(rawHorizon) && rawHorizon > 0 ? rawHorizon : 50

  const rawDt = Number(src.dt)
  const fallbackDt = Number.isFinite(defaultDt) ? defaultDt : 1.0
  const dtBase = Number.isFinite(rawDt) ? rawDt : fallbackDt
  const maxAllowedStep = Math.max(minStep, horizon)
  const step = Math.min(maxAllowedStep, Math.max(minStep, dtBase))
  const steps = Math.min(MAX_SIR_STEPS, Math.max(1, Math.round(horizon / step)))

  const rawBeta = src.beta === undefined ? 0.5 : Number(src.beta)
  const beta = Number.isFinite(rawBeta) ? Math.max(0, rawBeta) : 0.5

  const rawGamma = src.gamma === undefined ? 0.15 : Number(src.gamma)
  const gamma = Number.isFinite(rawGamma) ? Math.max(0, rawGamma) : 0.15

  const rawI0 = src.I0 === undefined ? 20 : Number(src.I0)
  const rawR0Init = src.R0Init === undefined ? 0 : Number(src.R0Init)
  let I0 = Number.isFinite(rawI0) && rawI0 > 0 ? rawI0 : 0
  let R0Init = Number.isFinite(rawR0Init) && rawR0Init > 0 ? rawR0Init : 0
  if (I0 + R0Init > N) {
    const scale = N / (I0 + R0Init)
    I0 *= scale
    R0Init *= scale
  }

  const r0 = gamma <= 0 ? (beta > 0 ? Infinity : 0) : beta / gamma

  return { N, I0, R0Init, beta, gamma, step, steps, horizon, r0 }
}

export function solveSirEuler(params = {}) {
  const { N, I0, R0Init, beta, gamma, step, steps, r0 } = sanitizeSirParams(params, 0.05, 1.0)
  let S = Math.max(0, N - I0 - R0Init)
  let I = I0
  let R = R0Init
  const points = [{ t: 0, S, I, R, total: S + I + R }]

  let firstNegativeTime = null
  let diverged = false
  let minS = S
  let minI = I
  let maxI = I
  let peakTime = 0
  let maxConservationErr = 0

  for (let k = 1; k <= steps; k++) {
    const t = k * step
    const { dS, dI, dR } = sirDeriv(S, I, R, beta, gamma, N)
    S = S + step * dS
    I = I + step * dI
    R = R + step * dR

    if (!Number.isFinite(S) || !Number.isFinite(I) || !Number.isFinite(R) || Math.abs(S) > N * 50 || Math.abs(I) > N * 50) {
      diverged = true
      points.push({ t, S: Math.max(-N * 2, Math.min(N * 3, S)), I: Math.max(-N * 2, Math.min(N * 3, I)), R: Math.max(-N * 2, Math.min(N * 3, R)), total: S + I + R, blownUp: true })
      break
    }

    if ((S < -1e-6 || I < -1e-6 || R < -1e-6) && firstNegativeTime === null) {
      firstNegativeTime = t
      diverged = true
    }
    if (I > N * 1.05 || S > N * 1.05) {
      diverged = true
    }
    if (S < minS) minS = S
    if (I < minI) minI = I
    if (I > maxI) {
      maxI = I
      peakTime = t
    }
    const consErr = Math.abs(S + I + R - N)
    if (consErr > maxConservationErr) maxConservationErr = consErr
    points.push({ t, S, I, R, total: S + I + R })
  }

  return {
    method: 'euler',
    dt: step,
    r0,
    points,
    diverged,
    firstNegativeTime,
    minS,
    minI,
    maxI,
    peakTime,
    maxConservationErr,
  }
}

export function solveSirRK4(params = {}) {
  const { N, I0, R0Init, beta, gamma, step, steps, r0 } = sanitizeSirParams(params, 0.02, 1.0)
  let S = Math.max(0, N - I0 - R0Init)
  let I = I0
  let R = R0Init
  const points = [{ t: 0, S, I, R, total: S + I + R }]

  let firstNegativeTime = null
  let diverged = false
  let minS = S
  let minI = I
  let maxI = I
  let peakTime = 0
  let maxConservationErr = 0

  for (let k = 1; k <= steps; k++) {
    const t = k * step
    const k1 = sirDeriv(S, I, R, beta, gamma, N)
    const k2 = sirDeriv(S + 0.5 * step * k1.dS, I + 0.5 * step * k1.dI, R + 0.5 * step * k1.dR, beta, gamma, N)
    const k3 = sirDeriv(S + 0.5 * step * k2.dS, I + 0.5 * step * k2.dI, R + 0.5 * step * k2.dR, beta, gamma, N)
    const k4 = sirDeriv(S + step * k3.dS, I + step * k3.dI, R + step * k3.dR, beta, gamma, N)

    S = S + (step / 6) * (k1.dS + 2 * k2.dS + 2 * k3.dS + k4.dS)
    I = I + (step / 6) * (k1.dI + 2 * k2.dI + 2 * k3.dI + k4.dI)
    R = R + (step / 6) * (k1.dR + 2 * k2.dR + 2 * k3.dR + k4.dR)

    if (!Number.isFinite(S) || !Number.isFinite(I) || !Number.isFinite(R) || Math.abs(S) > N * 50 || Math.abs(I) > N * 50) {
      diverged = true
      break
    }
    if ((S < -1e-6 || I < -1e-6 || R < -1e-6) && firstNegativeTime === null) {
      firstNegativeTime = t
      diverged = true
    }
    if (S < minS) minS = S
    if (I < minI) minI = I
    if (I > maxI) {
      maxI = I
      peakTime = t
    }
    const consErr = Math.abs(S + I + R - N)
    if (consErr > maxConservationErr) maxConservationErr = consErr
    points.push({ t, S, I, R, total: S + I + R })
  }

  return {
    method: 'rk4',
    dt: step,
    r0,
    points,
    diverged,
    firstNegativeTime,
    minS,
    minI,
    maxI,
    peakTime,
    maxConservationErr,
  }
}

function interpolateSeries(points, t) {
  if (!points.length) return { S: 0, I: 0, R: 0 }
  if (t <= points[0].t) return points[0]
  if (t >= points[points.length - 1].t) return points[points.length - 1]
  let lo = 0
  let hi = points.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (points[mid].t <= t) lo = mid
    else hi = mid
  }
  const a = points[lo]
  const b = points[hi]
  const w = (t - a.t) / Math.max(1e-12, b.t - a.t)
  return {
    S: a.S + w * (b.S - a.S),
    I: a.I + w * (b.I - a.I),
    R: a.R + w * (b.R - a.R),
  }
}

export function compareSirSolvers(params = {}) {
  const clean = sanitizeSirParams(params, 0.02, 1.0)
  const baseParams = {
    N: clean.N,
    I0: clean.I0,
    R0Init: clean.R0Init,
    beta: clean.beta,
    gamma: clean.gamma,
    horizon: clean.horizon,
  }
  const ref = solveSirRK4({ ...baseParams, dt: 0.05 })
  const euler = solveSirEuler({ ...baseParams, dt: clean.step })
  const rk4 = solveSirRK4({ ...baseParams, dt: clean.step })

  let eulerMaxErrI = 0
  for (const pt of euler.points) {
    const r = interpolateSeries(ref.points, pt.t)
    const err = Math.abs(pt.I - r.I)
    if (err > eulerMaxErrI) eulerMaxErrI = err
  }
  let rk4MaxErrI = 0
  for (const pt of rk4.points) {
    const r = interpolateSeries(ref.points, pt.t)
    const err = Math.abs(pt.I - r.I)
    if (err > rk4MaxErrI) rk4MaxErrI = err
  }

  return {
    r0: clean.r0,
    ref,
    euler,
    rk4,
    eulerMaxErrI,
    rk4MaxErrI,
  }
}

export function sweepSirStepSizes(params, stepList = [0.25, 0.5, 1.0, 2.0, 3.5, 5.0]) {
  const ref = solveSirRK4({ ...params, dt: 0.05 })
  return stepList.map((dt) => {
    const eu = solveSirEuler({ ...params, dt })
    const rk = solveSirRK4({ ...params, dt })
    let euErr = 0
    for (const pt of eu.points) {
      const r = interpolateSeries(ref.points, pt.t)
      euErr = Math.max(euErr, Math.abs(pt.I - r.I))
    }
    let rkErr = 0
    for (const pt of rk.points) {
      const r = interpolateSeries(ref.points, pt.t)
      rkErr = Math.max(rkErr, Math.abs(pt.I - r.I))
    }
    return {
      dt,
      eulerMaxErrI: euErr,
      rk4MaxErrI: rkErr,
      eulerDiverged: eu.diverged,
      rk4Diverged: rk.diverged,
      eulerMinS: eu.minS,
      eulerPeakI: eu.maxI,
      rk4PeakI: rk.maxI,
    }
  })
}

/* =========================================================================
 * 3. discrete-events：两阶段串联服务台事件驱动仿真与瓶颈排查
 * ========================================================================= */

export const DES_PRESETS = [
  {
    id: 'hospital-simultaneous',
    label: '卡片同源：检验科 3 窗同时换班 + 急单插队',
    note: '与知识卡片同源案例：医院检验科 08:00–12:00 共 3 个采样窗口，10:00（t=2h）全员同时交接 10 分钟，且 15% 急诊标本直接插队到队首。观察 10:00 队列骤增与普通患者 P90 等待放大。',
    lambda: 28,
    mu1: 12,
    c1: 3,
    mu2: 36,
    c2: 2,
    horizon: 4,
    seed: 42,
    numRuns: 12,
    shiftMode: 'simultaneous',
    shiftStartHour: 2.0,
    shiftDurationMin: 10,
    urgentRatio: 0.15,
  },
  {
    id: 'hospital-staggered',
    label: '卡片同源对照：检验科 3 窗错峰逐一换班',
    note: '与知识卡片同源对照：保持 3 窗口与 15% 急诊插队不变，将 10:00 交接改为错峰逐一换班（每次仅暂停 1 窗 10 分钟），对比峰值队长与普通患者 P90 等待的改善幅度。',
    lambda: 28,
    mu1: 12,
    c1: 3,
    mu2: 36,
    c2: 2,
    horizon: 4,
    seed: 42,
    numRuns: 12,
    shiftMode: 'staggered',
    shiftStartHour: 2.0,
    shiftDurationMin: 10,
    urgentRatio: 0.15,
  },
  {
    id: 'stage1-bottleneck',
    label: '前站安检瓶颈',
    note: '到达率 λ=18 人/h，前站单台服务率 20 人/h（ρ₁=0.90），后站 30 人/h（ρ₂=0.60），积压集中在前站。',
    lambda: 18,
    mu1: 20,
    c1: 1,
    mu2: 30,
    c2: 1,
    horizon: 8,
    seed: 42,
    numRuns: 12,
  },
  {
    id: 'bottleneck-shift',
    label: '前站扩容后瓶颈转移',
    note: '仅把前站增至 2 个窗口（ρ₁=0.45），后站维持单台 20 人/h（ρ₂=0.90），排队立刻转移并堆积在后站。',
    lambda: 18,
    mu1: 20,
    c1: 2,
    mu2: 20,
    c2: 1,
    horizon: 8,
    seed: 42,
    numRuns: 12,
  },
  {
    id: 'balanced-flow',
    label: '双站均衡流（低拥堵）',
    note: '双站有效产能均高于到达率（ρ₁=0.60, ρ₂=0.64），观察多组随机种子下的自然波动区间。',
    lambda: 18,
    mu1: 15,
    c1: 2,
    mu2: 28,
    c2: 1,
    horizon: 8,
    seed: 42,
    numRuns: 12,
  },
  {
    id: 'peak-overload',
    label: '高峰过载持续积压',
    note: '高峰到达 λ=26 人/h 超过前站单台能力（ρ₁=1.18），前站队列随时间单调抬升并截流下游。',
    lambda: 26,
    mu1: 22,
    c1: 1,
    mu2: 28,
    c2: 1,
    horizon: 8,
    seed: 42,
    numRuns: 12,
  },
]

function sampleExp(rng, rate) {
  const u = Math.max(1e-12, 1 - rng())
  return -Math.log(u) / Math.max(1e-9, rate)
}

const MAX_TANDEM_EVENTS = 50000

function invalidTandemResult(seed, horizon, invalidParams) {
  return {
    valid: false,
    truncated: false,
    invalidParams,
    seed,
    horizon: Number.isFinite(horizon) && horizon > 0 ? horizon : 0,
    arrived: 0,
    completed: 0,
    inSystemEnd: 0,
    conservationOk: false,
    rho1: null,
    rho2: null,
    empiricalUtil1: 0,
    empiricalUtil2: 0,
    avgQ1: 0,
    avgQ2: 0,
    maxQ1: 0,
    maxQ2: 0,
    avgWait1Min: 0,
    avgWait2Min: 0,
    avgTotalWaitMin: 0,
    avgSystemMin: 0,
    normalP90WaitMin: 0,
    urgentAvgWaitMin: 0,
    throughputPerHour: 0,
    bottleneck: 'invalid',
    timeline: [
      {
        idx: 0,
        t: 0,
        type: 'INVALID',
        label: '参数不合法，未执行仿真（' + invalidParams.join('、') + '）',
        q1: 0,
        q2: 0,
        busy1: 0,
        busy2: 0,
        arrived: 0,
        completed: 0,
      },
    ],
  }
}

export function simulateTandemEvents(params = {}) {
  const {
    lambda = 18,
    mu1 = 20,
    c1 = 1,
    mu2 = 30,
    c2 = 1,
    horizon = 8,
    seed = 42,
    shiftMode = 'none',
    shiftStartHour = 2.0,
    shiftDurationMin = 10,
    urgentRatio = 0,
  } = params && typeof params === 'object' ? params : {}

  const invalidParams = []
  if (!(Number.isFinite(lambda) && lambda >= 0)) invalidParams.push('lambda')
  if (!(Number.isFinite(mu1) && mu1 > 0)) invalidParams.push('mu1')
  if (!(Number.isFinite(c1) && Number.isInteger(c1) && c1 >= 1)) invalidParams.push('c1')
  if (!(Number.isFinite(mu2) && mu2 > 0)) invalidParams.push('mu2')
  if (!(Number.isFinite(c2) && Number.isInteger(c2) && c2 >= 1)) invalidParams.push('c2')
  if (!(Number.isFinite(horizon) && horizon > 0)) invalidParams.push('horizon')
  if (!(Number.isFinite(urgentRatio) && urgentRatio >= 0 && urgentRatio <= 1)) invalidParams.push('urgentRatio')
  const hasShift = shiftMode === 'simultaneous' || shiftMode === 'staggered'
  if (hasShift) {
    if (!Number.isFinite(shiftStartHour)) invalidParams.push('shiftStartHour')
    if (!(Number.isFinite(shiftDurationMin) && shiftDurationMin > 0)) invalidParams.push('shiftDurationMin')
  }
  if (invalidParams.length > 0) {
    return invalidTandemResult(seed, horizon, invalidParams)
  }

  // 采用公共随机数（CRN）拆分到达流、急单判定与两站服务流，确保同一 seed 下不同换班策略面对同一批顾客
  const arrRng = createSeededRng(seed)
  const urgRng = createSeededRng(seed + 10007)
  const svc1Rng = createSeededRng(seed + 20011)
  const svc2Rng = createSeededRng(seed + 30013)
  const cap1 = c1
  const cap2 = c2
  const T = horizon

  // Min-heap substitute (small active event set <= c1 + c2 + 1)
  const futureEvents = []
  let nextCustomerId = 1
  if (lambda > 0) {
    const firstArr = sampleExp(arrRng, lambda)
    if (firstArr <= T) {
      futureEvents.push({ t: firstArr, type: 'ARRIVAL_S1', cid: nextCustomerId++ })
    }
  }
  // Schedule Stage-1 shift handover events if enabled
  const shiftDurH = Math.max(1, shiftDurationMin) / 60
  let truncated = false
  if (shiftMode === 'simultaneous' && shiftStartHour > 0 && shiftStartHour < T) {
    futureEvents.push({ t: shiftStartHour, type: 'SHIFT_DOWN', delta: cap1, winLabel: '全员' })
    if (shiftStartHour + shiftDurH <= T) {
      futureEvents.push({ t: shiftStartHour + shiftDurH, type: 'SHIFT_UP', delta: cap1, winLabel: '全员' })
    }
  } else if (shiftMode === 'staggered' && shiftStartHour > 0 && shiftStartHour < T) {
    for (let w = 0; w < cap1; w++) {
      if (futureEvents.length >= MAX_TANDEM_EVENTS) {
        truncated = true
        break
      }
      const tDown = shiftStartHour + w * shiftDurH
      const tUp = tDown + shiftDurH
      if (tDown < T) {
        futureEvents.push({ t: tDown, type: 'SHIFT_DOWN', delta: 1, winLabel: '窗口 #' + (w + 1) })
      }
      if (tUp <= T) {
        futureEvents.push({ t: tUp, type: 'SHIFT_UP', delta: 1, winLabel: '窗口 #' + (w + 1) })
      }
    }
  }

  let clock = 0
  const q1 = []
  const q2 = []
  let activeCap1 = cap1
  let busy1 = 0
  let busy2 = 0
  const normalWaits1Min = []
  const urgentWaits1Min = []
  let arrived = 0
  let completed = 0

  let areaQ1 = 0
  let areaQ2 = 0
  let areaBusy1 = 0
  let areaBusy2 = 0
  let maxQ1 = 0
  let maxQ2 = 0
  let totalWait1 = 0
  let countWait1 = 0
  let totalWait2 = 0
  let countWait2 = 0
  let totalSystemTime = 0
  let conservationOk = true
  let eventCount = 0

  const timeline = [
    {
      idx: 0,
      t: 0,
      type: 'INIT',
      label: '仿真开始',
      q1: 0,
      q2: 0,
      busy1: 0,
      busy2: 0,
      arrived: 0,
      completed: 0,
    },
  ]

  while (futureEvents.length > 0) {
    if (eventCount >= MAX_TANDEM_EVENTS) {
      truncated = true
      break
    }
    eventCount += 1
    futureEvents.sort((a, b) => a.t - b.t)
    const ev = futureEvents.shift()
    if (ev.t > T) break

    const dt = ev.t - clock
    areaQ1 += q1.length * dt
    areaQ2 += q2.length * dt
    areaBusy1 += busy1 * dt
    areaBusy2 += busy2 * dt
    clock = ev.t

    let label = ''
    if (ev.type === 'SHIFT_DOWN') {
      activeCap1 = Math.max(0, activeCap1 - ev.delta)
      if (activeCap1 === 0) {
        // 全员同时交接期间窗口真正暂停服务，正在办理的剩余时长顺延 shiftDurH
        for (const fe of futureEvents) {
          if (fe.type === 'DEPART_S1') fe.t += shiftDurH
        }
      }
      label = ev.winLabel + '开始换班交接（前站可用窗口降至 ' + activeCap1 + '/' + cap1 + '）'
    } else if (ev.type === 'SHIFT_UP') {
      activeCap1 = Math.min(cap1, activeCap1 + ev.delta)
      let dispatched = 0
      while (busy1 < activeCap1 && q1.length > 0) {
        const nextCust = q1.shift()
        busy1 += 1
        const w1 = clock - nextCust.enterQ1
        totalWait1 += w1
        countWait1 += 1
        if (nextCust.urgent) urgentWaits1Min.push(w1 * 60)
        else normalWaits1Min.push(w1 * 60)
        const s1 = sampleExp(svc1Rng, mu1)
        futureEvents.push({ t: clock + s1, type: 'DEPART_S1', cid: nextCust.cid, arrTime: nextCust.arrTime, urgent: nextCust.urgent })
        dispatched += 1
      }
      label = ev.winLabel + '换班恢复（可用 ' + activeCap1 + '/' + cap1 + '，立即接诊 ' + dispatched + ' 人）'
    } else if (ev.type === 'ARRIVAL_S1') {
      arrived += 1
      const isUrgent = urgentRatio > 0 && urgRng() < urgentRatio
      const nextArr = clock + sampleExp(arrRng, lambda)
      if (nextArr <= T) {
        futureEvents.push({ t: nextArr, type: 'ARRIVAL_S1', cid: nextCustomerId++ })
      }
      if (busy1 < activeCap1) {
        busy1 += 1
        countWait1 += 1
        if (isUrgent) urgentWaits1Min.push(0)
        else normalWaits1Min.push(0)
        const s1 = sampleExp(svc1Rng, mu1)
        futureEvents.push({ t: clock + s1, type: 'DEPART_S1', cid: ev.cid, arrTime: clock, urgent: isUrgent })
        label = (isUrgent ? '急单 #' : '顾客 #') + ev.cid + ' 到达前站并立即受理'
      } else {
        const item = { cid: ev.cid, arrTime: clock, enterQ1: clock, urgent: isUrgent }
        if (isUrgent) {
          const firstNormalIdx = q1.findIndex((c) => !c.urgent)
          if (firstNormalIdx === -1) q1.push(item)
          else q1.splice(firstNormalIdx, 0, item)
          label = '急单 #' + ev.cid + ' 插队至队首（当前队长 ' + q1.length + '）'
        } else {
          q1.push(item)
          label = '顾客 #' + ev.cid + ' 到达前站排队（队尾 #' + q1.length + '）'
        }
        if (q1.length > maxQ1) maxQ1 = q1.length
      }
    } else if (ev.type === 'DEPART_S1') {
      busy1 -= 1
      if (busy1 < activeCap1 && q1.length > 0) {
        const nextCust = q1.shift()
        busy1 += 1
        const w1 = clock - nextCust.enterQ1
        totalWait1 += w1
        countWait1 += 1
        if (nextCust.urgent) urgentWaits1Min.push(w1 * 60)
        else normalWaits1Min.push(w1 * 60)
        const s1 = sampleExp(svc1Rng, mu1)
        futureEvents.push({ t: clock + s1, type: 'DEPART_S1', cid: nextCust.cid, arrTime: nextCust.arrTime, urgent: nextCust.urgent })
      }
      // Move departing customer to Stage 2
      if (busy2 < cap2) {
        busy2 += 1
        countWait2 += 1
        const s2 = sampleExp(svc2Rng, mu2)
        futureEvents.push({ t: clock + s2, type: 'DEPART_S2', cid: ev.cid, arrTime: ev.arrTime })
        label = '顾客 #' + ev.cid + ' 离开前站 → 直接进入后站服务'
      } else {
        q2.push({ cid: ev.cid, arrTime: ev.arrTime, enterQ2: clock })
        if (q2.length > maxQ2) maxQ2 = q2.length
        label = '顾客 #' + ev.cid + ' 离开前站 → 后站排队（队尾 #' + q2.length + '）'
      }
    } else if (ev.type === 'DEPART_S2') {
      busy2 -= 1
      completed += 1
      totalSystemTime += clock - ev.arrTime
      if (q2.length > 0) {
        const nextCust = q2.shift()
        busy2 += 1
        totalWait2 += clock - nextCust.enterQ2
        countWait2 += 1
        const s2 = sampleExp(svc2Rng, mu2)
        futureEvents.push({ t: clock + s2, type: 'DEPART_S2', cid: nextCust.cid, arrTime: nextCust.arrTime })
      }
      label = '顾客 #' + ev.cid + ' 完成两站服务离开'
    }

    const inSystem = q1.length + busy1 + q2.length + busy2
    if (arrived !== completed + inSystem) {
      conservationOk = false
    }

    timeline.push({
      idx: timeline.length,
      t: clock,
      type: ev.type,
      label,
      q1: q1.length,
      q2: q2.length,
      busy1,
      busy2,
      arrived,
      completed,
    })
  }

  // Integrate tail to horizon T
  const tailDt = Math.max(0, T - clock)
  areaQ1 += q1.length * tailDt
  areaQ2 += q2.length * tailDt
  areaBusy1 += busy1 * tailDt
  areaBusy2 += busy2 * tailDt

  const rho1 = lambda / (cap1 * mu1)
  const rho2 = lambda / (cap2 * mu2)
  const empiricalUtil1 = areaBusy1 / (cap1 * T)
  const empiricalUtil2 = areaBusy2 / (cap2 * T)
  const avgQ1 = areaQ1 / T
  const avgQ2 = areaQ2 / T
  const avgWait1Min = countWait1 > 0 ? (totalWait1 / countWait1) * 60 : 0
  const avgWait2Min = countWait2 > 0 ? (totalWait2 / countWait2) * 60 : 0
  const avgTotalWaitMin = avgWait1Min + avgWait2Min
  const avgSystemMin = completed > 0 ? (totalSystemTime / completed) * 60 : 0

  let bottleneck = 'balanced'
  if (rho1 >= 1 && rho2 >= 1) bottleneck = 'overloaded-both'
  else if (rho1 - rho2 > 0.08 || (avgQ1 > avgQ2 * 1.4 && avgQ1 >= 0.8)) bottleneck = 'stage1'
  else if (rho2 - rho1 > 0.08 || (avgQ2 > avgQ1 * 1.4 && avgQ2 >= 0.8)) bottleneck = 'stage2'

  return {
    valid: true,
    truncated,
    seed,
    horizon: T,
    arrived,
    completed,
    inSystemEnd: q1.length + busy1 + q2.length + busy2,
    conservationOk,
    rho1,
    rho2,
    empiricalUtil1,
    empiricalUtil2,
    avgQ1,
    avgQ2,
    maxQ1,
    maxQ2,
    avgWait1Min,
    avgWait2Min,
    avgTotalWaitMin,
    avgSystemMin,
    normalP90WaitMin: normalWaits1Min.length ? summarizeNumbers(normalWaits1Min).p90 : 0,
    urgentAvgWaitMin: urgentWaits1Min.length ? summarizeNumbers(urgentWaits1Min).mean : 0,
    throughputPerHour: completed / T,
    bottleneck,
    timeline,
  }
}

export function runTandemEnsemble(params = {}) {
  const src = params && typeof params === 'object' ? params : {}
  const rawNumRuns = Number(src.numRuns)
  const numRuns = Number.isFinite(rawNumRuns) && rawNumRuns > 0 ? Math.max(1, Math.min(30, Math.round(rawNumRuns))) : 12
  const baseSeed = Math.floor(Number(src.seed) || 42)
  const runs = []
  for (let i = 0; i < numRuns; i++) {
    runs.push(simulateTandemEvents({ ...src, seed: baseSeed + i * 17 }))
  }
  const waitStats = summarizeNumbers(runs.map((r) => r.avgTotalWaitMin))
  const normalP90Stats = summarizeNumbers(runs.map((r) => r.normalP90WaitMin))
  const maxQ1Stats = summarizeNumbers(runs.map((r) => r.maxQ1))
  const maxQ2Stats = summarizeNumbers(runs.map((r) => r.maxQ2))
  const util1Stats = summarizeNumbers(runs.map((r) => r.empiricalUtil1))
  const util2Stats = summarizeNumbers(runs.map((r) => r.empiricalUtil2))
  const bottleneckCounts = { stage1: 0, stage2: 0, balanced: 0, 'overloaded-both': 0 }
  for (const r of runs) bottleneckCounts[r.bottleneck] = (bottleneckCounts[r.bottleneck] || 0) + 1

  return {
    valid: runs.every((r) => r.valid !== false),
    truncated: runs.some((r) => r.truncated === true),
    primary: runs[0],
    runs,
    waitStats,
    normalP90Stats,
    maxQ1Stats,
    maxQ2Stats,
    util1Stats,
    util2Stats,
    bottleneckCounts,
    allConserved: runs.every((r) => r.conservationOk),
  }
}

/* =========================================================================
 * 4. decision-tree：二维决策树分裂、过拟合剪枝与斜边界反例
 * ========================================================================= */

export const TREE_DATASETS = [
  {
    id: 'noisy-quadrants',
    label: '卡片同源：共享单车高峰需求分类（过拟合剪枝）',
    note: '与知识卡片同源场景：以气温（x₁）与时段/湿度适宜度（x₂）判断共享单车高峰需求，混入约 15% 现实天气与临时活动噪声；单棵未剪枝深树训练集准确率持续攀升，验证集却先升后降。',
    xLabel: '特征 x₁（气温指标，0–10）',
    yLabel: '特征 x₂（湿度/时段适宜度，0–10）',
  },
  {
    id: 'oblique-boundary',
    label: '斜对角边界（阶梯近似反例）',
    note: '真实分类面是 45° 斜线 x₁ + x₂ = 10；决策树只能做轴平行切分，被迫用多层锯齿阶梯去逼近一条直线。',
    xLabel: '特征 x₁（收入指数）',
    yLabel: '特征 x₂（信用指数）',
  },
  {
    id: 'clean-axis',
    label: '纯净轴平行规则（无噪声基线）',
    note: '无标注噪声的规则区域，2~3 层即可接近 100% 分类，继续加深不再带来验证收益。',
    xLabel: '特征 x₁（温度指标）',
    yLabel: '特征 x₂（湿度指标）',
  },
]

export function generateTreeDataset(datasetId, seed = 2026) {
  const rng = createSeededRng(seed + (datasetId === 'oblique-boundary' ? 99 : datasetId === 'clean-axis' ? 199 : 0))
  const train = []
  const val = []

  const makePoint = (isTrain) => {
    const x1 = 0.3 + rng() * 9.4
    const x2 = 0.3 + rng() * 9.4
    let trueLabel = 0
    if (datasetId === 'oblique-boundary') {
      trueLabel = x1 + x2 >= 10 ? 1 : 0
      const flip = Math.abs(x1 + x2 - 10) < 0.45 && rng() < 0.15
      return { x1, x2, y: flip ? 1 - trueLabel : trueLabel }
    }
    if (datasetId === 'clean-axis') {
      trueLabel = (x1 >= 4.5 && x2 >= 4.2) || (x1 < 4.5 && x2 < 3.0) ? 1 : 0
      return { x1, x2, y: trueLabel }
    }
    // noisy-quadrants: 2-split rectangular rule + ~16% label noise (peaks at depth 2-3, overfits at depth 5-6)
    trueLabel = x1 >= 4.6 && x2 >= 4.4 ? 1 : 0
    const noiseRate = isTrain ? 0.16 : 0.15
    const y = rng() < noiseRate ? 1 - trueLabel : trueLabel
    return { x1, x2, y }
  }

  for (let i = 0; i < 110; i++) train.push(makePoint(true))
  for (let i = 0; i < 90; i++) val.push(makePoint(false))
  return { datasetId, train, val }
}

export function computeImpurity(points, criterion = 'gini') {
  const n = points.length
  if (n === 0) return 0
  let c1 = 0
  for (const p of points) if (p.y === 1) c1++
  const p1 = c1 / n
  const p0 = 1 - p1
  if (criterion === 'entropy') {
    let h = 0
    if (p0 > 0) h -= p0 * Math.log2(p0)
    if (p1 > 0) h -= p1 * Math.log2(p1)
    return h
  }
  return 1 - p0 * p0 - p1 * p1
}

export function trainDecisionTree2D(
  trainPoints,
  { maxDepth = 3, minSamplesLeaf = 3, criterion = 'gini' } = {},
) {
  let nextNodeId = 1
  const splits = []
  const leaves = []

  function build(points, depth, bounds) {
    const id = nextNodeId++
    const n = points.length
    let c1 = 0
    for (const p of points) if (p.y === 1) c1++
    const c0 = n - c1
    const prediction = c1 >= c0 ? 1 : 0
    const impurity = computeImpurity(points, criterion)

    const baseNode = {
      id,
      depth,
      samples: n,
      classCounts: [c0, c1],
      prediction,
      impurity,
      bounds,
      isLeaf: true,
      feature: null,
      threshold: null,
      gain: 0,
      left: null,
      right: null,
    }

    if (depth >= maxDepth || impurity < 1e-9 || n < 2 * minSamplesLeaf) {
      leaves.push(baseNode)
      return baseNode
    }

    let bestGain = 1e-7
    let bestFeature = null
    let bestThreshold = null
    let bestLeft = null
    let bestRight = null

    for (const feat of ['x1', 'x2']) {
      const sorted = [...points].sort((a, b) => a[feat] - b[feat])
      for (let i = minSamplesLeaf - 1; i < n - minSamplesLeaf; i++) {
        if (Math.abs(sorted[i][feat] - sorted[i + 1][feat]) < 1e-9) continue
        const thr = 0.5 * (sorted[i][feat] + sorted[i + 1][feat])
        const leftPts = sorted.slice(0, i + 1)
        const rightPts = sorted.slice(i + 1)
        const impL = computeImpurity(leftPts, criterion)
        const impR = computeImpurity(rightPts, criterion)
        const weightedImp = (leftPts.length / n) * impL + (rightPts.length / n) * impR
        const gain = impurity - weightedImp
        if (gain > bestGain) {
          bestGain = gain
          bestFeature = feat
          bestThreshold = thr
          bestLeft = leftPts
          bestRight = rightPts
        }
      }
    }

    if (!bestFeature) {
      leaves.push(baseNode)
      return baseNode
    }

    const leftBounds =
      bestFeature === 'x1'
        ? { ...bounds, xMax: bestThreshold }
        : { ...bounds, yMax: bestThreshold }
    const rightBounds =
      bestFeature === 'x1'
        ? { ...bounds, xMin: bestThreshold }
        : { ...bounds, yMin: bestThreshold }

    const node = {
      ...baseNode,
      isLeaf: false,
      feature: bestFeature,
      threshold: bestThreshold,
      gain: bestGain,
    }
    splits.push({
      id,
      depth,
      feature: bestFeature,
      threshold: bestThreshold,
      gain: bestGain,
      bounds,
      samples: n,
    })
    node.left = build(bestLeft, depth + 1, leftBounds)
    node.right = build(bestRight, depth + 1, rightBounds)
    return node
  }

  const root = build(trainPoints, 0, { xMin: 0, xMax: 10, yMin: 0, yMax: 10 })
  const orderedSplits = [...splits].sort((a, b) => a.depth - b.depth || a.id - b.id)

  return {
    root,
    splits: orderedSplits,
    leaves,
    nodeCount: nextNodeId - 1,
    leafCount: leaves.length,
    maxDepth,
    minSamplesLeaf,
    criterion,
  }
}

export function predictTreePoint(node, pt) {
  let cur = node
  while (cur && !cur.isLeaf) {
    cur = pt[cur.feature] <= cur.threshold ? cur.left : cur.right
  }
  return cur ? cur.prediction : 0
}

export function evaluateTreeAccuracy(treeRoot, points) {
  if (!points.length) return 0
  let correct = 0
  for (const pt of points) {
    if (predictTreePoint(treeRoot, pt) === pt.y) correct++
  }
  return correct / points.length
}

export function computeDepthComplexityCurve(
  datasetId,
  { minSamplesLeaf = 2, criterion = 'gini', seed = 2026 } = {},
) {
  const ds = generateTreeDataset(datasetId, seed)
  const rows = []
  for (let depth = 1; depth <= 6; depth++) {
    const model = trainDecisionTree2D(ds.train, { maxDepth: depth, minSamplesLeaf, criterion })
    const trainAcc = evaluateTreeAccuracy(model.root, ds.train)
    const valAcc = evaluateTreeAccuracy(model.root, ds.val)
    rows.push({
      depth,
      trainAcc,
      valAcc,
      gap: trainAcc - valAcc,
      leafCount: model.leafCount,
      nodeCount: model.nodeCount,
    })
  }
  return { dataset: ds, rows }
}
