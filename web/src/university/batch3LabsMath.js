/* =========================================================================
 * 第三批深度建模实验室 · 纯数学与仿真内核（零 DOM/React 依赖，供 UI 与单元测试共用）
 * 覆盖卡片：
 *   1. monte-carlo    —— 蒙特卡洛收敛、1/sqrt(N) 理论包络与多组独立运行稳定性
 *   2. queuing-theory —— M/M/1 与 M/M/c 排队论、临界爆炸、ρ>=1 发散与单快/双慢对照
 *   3. pca            —— 主成分分析投影、重构误差守恒、量纲绑架与非线性失败边界
 * ========================================================================= */

export function createRng(seed = 42) {
  let a = (Number(seed) >>> 0) || 1
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function sampleStandardNormal(rng) {
  const u1 = Math.max(1e-12, rng())
  const u2 = rng()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

function sampleExponential(rng, rate) {
  if (!(rate > 0)) return Infinity
  const u = Math.max(1e-12, 1 - rng())
  return -Math.log(u) / rate
}

/* =========================================================================
 * Lab 1 · 蒙特卡洛仿真（monte-carlo）
 * ========================================================================= */

export const MC_SCENARIOS = [
  {
    id: 'quarter-circle',
    label: '单位圆面积（估计 π/4）',
    shortLabel: '圆域面积',
    metricName: '区域面积估计值',
    unit: '',
    trueValue: Math.PI / 4,
    trueLabel: 'π/4 ≈ 0.7854',
    defaultParam: 1.0,
    paramLabel: '圆弧半径 r',
    paramMin: 0.55,
    paramMax: 1.0,
    paramStep: 0.05,
    description: '在 [0,1]×[0,1] 单位正方形内均匀投点，统计落入 x² + y² ≤ r² 的比例，验证估计误差按 1/√N 收敛。',
  },
  {
    id: 'complex-lobe',
    label: '非规则叶片区域面积',
    shortLabel: '叶片区域',
    metricName: '叶片面积估计值',
    unit: '',
    trueValue: 0.353682, // 默认参数 r = 0.78 时的数值积分基准，随参数 r 由 getMcTrueValue 动态重算
    trueLabel: '高精度网格基准',
    defaultParam: 0.78,
    paramLabel: '叶片尺度参数 a',
    paramMin: 0.55,
    paramMax: 0.92,
    paramStep: 0.03,
    description: '用随机投点处理解析积分繁琐的非规则弯月/叶片边界，体会蒙特卡洛对几何形状的普适性。',
  },
  {
    id: 'engineering-risk',
    label: '结构抗力-荷载超限风险',
    shortLabel: '超限风险',
    metricName: '失效概率 P(R < S)',
    unit: '',
    trueValue: 0.029391, // 默认相关性 r = 0.55 时的解析值 P(R < S)，随参数 r 由 getMcTrueValue 动态重算
    trueLabel: '解析正态基准',
    defaultParam: 0.55,
    paramLabel: '荷载-抗力相关系数 ρ',
    paramMin: -0.6,
    paramMax: 0.8,
    paramStep: 0.1,
    description: '抗力 R ~ N(100, 12²) 与荷载 S ~ N(80, 10²) 联合抽样，对比“错误假设独立”与“保留输入相关性”对超限风险的显著差异。',
  },
]

function normalCdf(z) {
  // Abramowitz & Stegun 7.1.26 高精度近似（误差 < 1.5e-7）
  const sign = z < 0 ? -1 : 1
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return 0.5 * (1 + sign * y)
}

export function isPointInsideMcTarget(scenarioId, x, y, param) {
  if (scenarioId === 'quarter-circle') {
    const r = Math.min(1, Math.max(0.5, param))
    return x * x + y * y <= r * r
  }
  if (scenarioId === 'complex-lobe') {
    const a = Math.min(0.95, Math.max(0.5, param))
    const dx = x - 0.48
    const dy = y - 0.5
    const r = Math.hypot(dx, dy)
    const theta = Math.atan2(dy, dx)
    const boundary = a * 0.42 * (1 + 0.28 * Math.cos(3 * theta) - 0.14 * Math.sin(2 * theta))
    return r <= boundary
  }
  // engineering-risk: x = R, y = S -> failure when R < S
  return x < y
}

export function getMcTrueValue(scenarioId, param) {
  if (scenarioId === 'quarter-circle') {
    const r = Math.min(1, Math.max(0.5, param))
    return (Math.PI * r * r) / 4
  }
  if (scenarioId === 'complex-lobe') {
    // 极坐标精确积分：1/2 ∫_0^{2π} boundary(θ)^2 dθ（由于图形完全在 [0,1]^2 内）
    const a = Math.min(0.95, Math.max(0.5, param))
    const steps = 720
    const dTheta = (2 * Math.PI) / steps
    let area = 0
    for (let i = 0; i < steps; i++) {
      const th = (i + 0.5) * dTheta
      const rad = a * 0.42 * (1 + 0.28 * Math.cos(3 * th) - 0.14 * Math.sin(2 * th))
      area += 0.5 * rad * rad * dTheta
    }
    return area
  }
  // engineering-risk: R ~ N(100, 12^2), S ~ N(80, 10^2), corr = param
  // M = R - S ~ N(20, 144 + 100 - 2 * rho * 120)
  const rho = Math.max(-0.9, Math.min(0.9, param))
  const varM = 144 + 100 - 2 * rho * 12 * 10
  const sdM = Math.sqrt(Math.max(1e-6, varM))
  return normalCdf(-20 / sdM)
}

export function runMonteCarloTrial(scenarioId, maxN = 2000, seed = 101, param = 1.0) {
  const N = Math.max(20, Math.min(10000, Math.round(maxN)))
  const rng = createRng(seed)
  const trueVal = getMcTrueValue(scenarioId, param)
  const points = []
  const checkpoints = []
  let hits = 0

  // 均匀挑选最多 50 个收敛曲线采样点（含对数加密与终点）
  const checkpointSet = new Set([10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 500, 700, 1000, 1500, 2000, 3000, 4000, 5000, N])
  const step = Math.max(1, Math.floor(N / 40))
  for (let i = step; i <= N; i += step) checkpointSet.add(i)

  const rho = scenarioId === 'engineering-risk' ? Math.max(-0.9, Math.min(0.9, param)) : 0
  const sqrtOneMinusRho2 = Math.sqrt(Math.max(0, 1 - rho * rho))

  for (let i = 1; i <= N; i++) {
    let x, y, inside
    if (scenarioId === 'engineering-risk') {
      const z1 = sampleStandardNormal(rng)
      const z2 = sampleStandardNormal(rng)
      const rVal = 100 + 12 * z1
      const sVal = 80 + 10 * (rho * z1 + sqrtOneMinusRho2 * z2)
      inside = rVal < sVal
      // 归一化到 [0,1] 便于统一散点画布展示（R ∈ [55, 145], S ∈ [40, 120]）
      x = Math.max(0.01, Math.min(0.99, (rVal - 55) / 90))
      y = Math.max(0.01, Math.min(0.99, (sVal - 40) / 80))
    } else {
      x = rng()
      y = rng()
      inside = isPointInsideMcTarget(scenarioId, x, y, param)
    }

    if (inside) hits += 1
    if (i <= 2000) {
      points.push({ index: i, x, y, inside })
    }

    if (checkpointSet.has(i) && i <= N) {
      const est = hits / i
      const se = Math.sqrt(Math.max(0, est * (1 - est)) / i)
      checkpoints.push({
        n: i,
        hits,
        estimate: est,
        absError: Math.abs(est - trueVal),
        se,
      })
    }
  }

  const finalEstimate = hits / N
  const finalSe = Math.sqrt(Math.max(0, finalEstimate * (1 - finalEstimate)) / N)

  return {
    scenarioId,
    seed,
    n: N,
    param,
    trueValue: trueVal,
    hits,
    estimate: finalEstimate,
    absError: Math.abs(finalEstimate - trueVal),
    se: finalSe,
    ci95: [Math.max(0, finalEstimate - 1.96 * finalSe), Math.min(1, finalEstimate + 1.96 * finalSe)],
    points,
    checkpoints,
  }
}

export function runMonteCarloEnsemble(scenarioId, n = 1000, numTrials = 10, baseSeed = 101, param = 1.0) {
  const count = Math.max(3, Math.min(24, Math.round(numTrials)))
  const trueVal = getMcTrueValue(scenarioId, param)
  const trials = []
  for (let k = 0; k < count; k++) {
    trials.push(runMonteCarloTrial(scenarioId, n, baseSeed + k * 37, param))
  }

  const estimates = trials.map((t) => t.estimate)
  const errors = trials.map((t) => t.absError)
  const mean = estimates.reduce((s, v) => s + v, 0) / count
  const variance = estimates.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, count - 1)
  const sd = Math.sqrt(variance)
  const meanAbsError = errors.reduce((s, v) => s + v, 0) / count
  const minAbsError = Math.min(...errors)
  const maxAbsError = Math.max(...errors)
  const theoreticalSd = Math.sqrt(Math.max(0, trueVal * (1 - trueVal)) / n)
  const coverCount = trials.filter((t) => trueVal >= t.ci95[0] && trueVal <= t.ci95[1]).length

  // 理论 1/sqrt(N) 包络线（±1.96 * sqrt(p(1-p)/N)）
  const envelope = trials[0].checkpoints.map((cp) => {
    const half = 1.96 * Math.sqrt(Math.max(0, trueVal * (1 - trueVal)) / cp.n)
    return {
      n: cp.n,
      upper: Math.min(1, trueVal + half),
      lower: Math.max(0, trueVal - half),
      halfWidth: half,
    }
  })

  return {
    scenarioId,
    n,
    numTrials: count,
    baseSeed,
    param,
    trueValue: trueVal,
    trials,
    mean,
    sd,
    theoreticalSd,
    meanAbsError,
    minAbsError,
    maxAbsError,
    coverRate: coverCount / count,
    envelope,
  }
}

/* =========================================================================
 * Lab 2 · 排队论 M/M/1 与 M/M/c 临界爆炸（queuing-theory）
 * ========================================================================= */

export const QUEUE_PRESETS = [
  {
    id: 'canteen-normal',
    label: '食堂常规窗口（ρ = 0.70）',
    lambda: 14,
    mu: 20,
    c: 1,
    horizon: 20,
    note: '服务能力留有 30% 裕量，系统稳定，平均排队人数温和。',
  },
  {
    id: 'canteen-critical',
    label: '午高峰临界逼近（ρ = 0.92）',
    lambda: 18.4,
    mu: 20,
    c: 1,
    horizon: 20,
    note: '利用率仅比 0.70 高 22 个百分点，但平均队长与等待时间呈非线性跃升。',
  },
  {
    id: 'er-overload',
    label: '到达超载发散（ρ = 1.10）',
    lambda: 22,
    mu: 20,
    c: 1,
    horizon: 20,
    note: 'λ > c·μ 时稳态不存在，队长随时间持续累积发散，无法靠等更久恢复平稳。',
  },
  {
    id: 'dual-window',
    label: '双窗口分流对照（c = 2, ρ = 0.80）',
    lambda: 16,
    mu: 10,
    c: 2,
    horizon: 20,
    note: '与单快窗口（c=1, μ=20）总服务能力相同，可直接对比排队概率与总逗留时间差异。',
  },
]

function factorial(n) {
  let res = 1
  for (let i = 2; i <= n; i++) res *= i
  return res
}

export function computeMMcSteadyState(lambda, mu, c = 1) {
  const validLambda = Number.isFinite(lambda) && lambda >= 0
  const validMu = Number.isFinite(mu) && mu > 0
  const validServers = Number.isFinite(c) && Number.isInteger(c) && c >= 1
  const servers = validServers ? Math.min(6, c) : null
  if (!(validLambda && validMu && validServers)) {
    return {
      stable: false,
      diverged: true,
      lambda,
      mu,
      c: servers,
      rho: Infinity,
      reason: '到达率、服务率或服务台数量不合法（需满足 λ ≥ 0、μ > 0 且 c 为正整数，且均为有限数值）。',
    }
  }

  const a = lambda / mu // offered load
  const rho = a / servers

  if (rho >= 1) {
    return {
      stable: false,
      diverged: true,
      lambda,
      mu,
      c: servers,
      rho,
      offeredLoad: a,
      P0: 0,
      pWait: 1,
      Lq: Infinity,
      L: Infinity,
      Wq: Infinity,
      W: Infinity,
      growthRatePerUnitTime: lambda - servers * mu,
      reason:
        rho === 1
          ? '临界边界 ρ = 1（λ = c·μ）：随机波动导致队长长期漂移，不存在有限稳态均值。'
          : '到达率 λ = ' +
            lambda.toFixed(1) +
            ' 超过总服务能力 c·μ = ' +
            (servers * mu).toFixed(1) +
            '（ρ = ' +
            rho.toFixed(2) +
            ' > 1），队列以约 ' +
            (lambda - servers * mu).toFixed(1) +
            ' 人/单位时间的净速率持续发散。',
    }
  }

  if (lambda === 0) {
    return {
      stable: true,
      diverged: false,
      lambda: 0,
      mu,
      c: servers,
      rho: 0,
      offeredLoad: 0,
      P0: 1,
      pWait: 0,
      Lq: 0,
      L: 0,
      Wq: 0,
      W: 1 / mu,
      littleCheckL: 0,
      littleCheckLq: 0,
    }
  }

  // Erlang-C 精确稳态公式
  let sum = 0
  for (let n = 0; n < servers; n++) {
    sum += Math.pow(a, n) / factorial(n)
  }
  const lastTerm = (Math.pow(a, servers) / factorial(servers)) * (1 / (1 - rho))
  const P0 = 1 / (sum + lastTerm)
  const pWait = lastTerm * P0
  const Lq = (pWait * rho) / (1 - rho)
  const Wq = Lq / lambda
  const W = Wq + 1 / mu
  const L = Lq + a

  return {
    stable: true,
    diverged: false,
    lambda,
    mu,
    c: servers,
    rho,
    offeredLoad: a,
    P0,
    pWait,
    Lq,
    L,
    Wq,
    W,
    littleCheckL: lambda * W,
    littleCheckLq: lambda * Wq,
  }
}

export function compareFastVsDualSlow(lambda, muSlow) {
  const singleFast = computeMMcSteadyState(lambda, muSlow * 2, 1)
  const dualSlow = computeMMcSteadyState(lambda, muSlow, 2)
  return {
    lambda,
    totalCapacity: muSlow * 2,
    singleFast,
    dualSlow,
    deltaW: singleFast.stable && dualSlow.stable ? dualSlow.W - singleFast.W : null,
    deltaWq: singleFast.stable && dualSlow.stable ? dualSlow.Wq - singleFast.Wq : null,
    deltaLq: singleFast.stable && dualSlow.stable ? dualSlow.Lq - singleFast.Lq : null,
  }
}

export function simulateQueueEvents(lambda, mu, c = 1, horizon = 20, seed = 202) {
  const servers = Math.max(1, Math.min(6, Math.round(c)))
  const T = Math.max(2, Math.min(100, Number(horizon) || 20))
  const rng = createRng(seed)

  // 离散事件仿真：跟踪当前时间 t、各服务台空闲时间、等待队列到达时间戳
  let t = 0
  let nextArrival = lambda > 0 ? sampleExponential(rng, lambda) : Infinity
  const serverFreeAt = Array(servers).fill(0)
  const waitingArrivals = []
  const waitTimes = []
  const events = [{ index: 0, t: 0, type: 'init', queueLen: 0, busy: 0, inSystem: 0 }]

  let areaQ = 0
  let areaL = 0
  let maxQueue = 0
  let maxInSystem = 0
  let totalArrivals = 0
  let totalServed = 0
  let eventCap = 0

  while (t < T && eventCap < 4000) {
    // 找到最早完成的在服服务台
    let nextDepart = Infinity
    let departIdx = -1
    for (let i = 0; i < servers; i++) {
      if (serverFreeAt[i] > t && serverFreeAt[i] < nextDepart) {
        nextDepart = serverFreeAt[i]
        departIdx = i
      }
    }

    const nextT = Math.min(nextArrival, nextDepart, T)
    const busyCount = serverFreeAt.filter((ft) => ft > t).length
    const dt = nextT - t
    if (dt > 0) {
      areaQ += waitingArrivals.length * dt
      areaL += (waitingArrivals.length + busyCount) * dt
    }
    t = nextT
    if (t >= T) break

    eventCap += 1
    if (nextArrival <= nextDepart) {
      totalArrivals += 1
      // 检查是否有空闲服务台
      let freeIdx = -1
      for (let i = 0; i < servers; i++) {
        if (serverFreeAt[i] <= t) {
          freeIdx = i
          break
        }
      }
      if (freeIdx >= 0) {
        waitTimes.push(0)
        serverFreeAt[freeIdx] = t + sampleExponential(rng, mu)
      } else {
        waitingArrivals.push(t)
      }
      nextArrival = t + sampleExponential(rng, lambda)
      const curBusy = serverFreeAt.filter((ft) => ft > t).length
      const qLen = waitingArrivals.length
      const inSys = qLen + curBusy
      if (qLen > maxQueue) maxQueue = qLen
      if (inSys > maxInSystem) maxInSystem = inSys
      events.push({ index: events.length, t, type: 'arrive', queueLen: qLen, busy: curBusy, inSystem: inSys })
    } else {
      totalServed += 1
      if (waitingArrivals.length > 0) {
        const arrT = waitingArrivals.shift()
        waitTimes.push(t - arrT)
        serverFreeAt[departIdx] = t + sampleExponential(rng, mu)
      } else {
        serverFreeAt[departIdx] = t
      }
      const curBusy = serverFreeAt.filter((ft) => ft > t).length
      const qLen = waitingArrivals.length
      const inSys = qLen + curBusy
      events.push({ index: events.length, t, type: 'depart', queueLen: qLen, busy: curBusy, inSystem: inSys })
    }
  }

  // 均匀时间网格抽样（用于多组轨迹叠加对比）
  const gridPoints = 41
  const gridSeries = []
  let ptr = 0
  for (let g = 0; g < gridPoints; g++) {
    const gt = (g / (gridPoints - 1)) * T
    while (ptr + 1 < events.length && events[ptr + 1].t <= gt) ptr += 1
    gridSeries.push({ t: gt, queueLen: events[ptr].queueLen, inSystem: events[ptr].inSystem })
  }

  const meanWait = waitTimes.length > 0 ? waitTimes.reduce((s, w) => s + w, 0) / waitTimes.length : 0
  const maxWait = waitTimes.length > 0 ? Math.max(...waitTimes) : 0

  return {
    seed,
    lambda,
    mu,
    c: servers,
    horizon: T,
    events,
    gridSeries,
    timeAvgLq: areaQ / T,
    timeAvgL: areaL / T,
    meanWait,
    maxWait,
    maxQueue,
    maxInSystem,
    finalQueue: waitingArrivals.length,
    totalArrivals,
    totalServed,
    waitTimes,
  }
}

export function runQueueEnsemble(lambda, mu, c = 1, horizon = 20, numTrials = 8, baseSeed = 202) {
  const count = Math.max(3, Math.min(16, Math.round(numTrials)))
  const analytical = computeMMcSteadyState(lambda, mu, c)
  const trials = []
  for (let k = 0; k < count; k++) {
    trials.push(simulateQueueEvents(lambda, mu, c, horizon, baseSeed + k * 53))
  }

  const avgLq = trials.reduce((s, r) => s + r.timeAvgLq, 0) / count
  const avgL = trials.reduce((s, r) => s + r.timeAvgL, 0) / count
  const avgWait = trials.reduce((s, r) => s + r.meanWait, 0) / count
  const finalQueues = trials.map((r) => r.finalQueue)
  const meanFinalQueue = finalQueues.reduce((s, v) => s + v, 0) / count

  const gridLen = trials[0].gridSeries.length
  const meanTrajectory = []
  for (let g = 0; g < gridLen; g++) {
    const t = trials[0].gridSeries[g].t
    const qs = trials.map((r) => r.gridSeries[g].queueLen)
    const meanQ = qs.reduce((s, v) => s + v, 0) / count
    const minQ = Math.min(...qs)
    const maxQ = Math.max(...qs)
    meanTrajectory.push({ t, meanQ, minQ, maxQ })
  }

  return {
    analytical,
    trials,
    avgLq,
    avgL,
    avgWait,
    meanFinalQueue,
    meanTrajectory,
  }
}

export function buildCriticalExplosionTable(mu = 20, c = 1) {
  const rhos = [0.5, 0.7, 0.8, 0.9, 0.95, 0.99, 1.05]
  return rhos.map((rho) => {
    const lambda = rho * c * mu
    const res = computeMMcSteadyState(lambda, mu, c)
    return {
      rho,
      lambda,
      stable: res.stable,
      Lq: res.Lq,
      Wq: res.Wq,
      W: res.W,
      pWait: res.pWait,
    }
  })
}

/* =========================================================================
 * Lab 3 · 主成分分析 PCA 投影与量纲绑架（pca）
 * ========================================================================= */

function generatePcaDatasets() {
  // 1. 强线性相关（学生体测：身高 cm vs 臂展 cm，量纲一致）
  const rng1 = createRng(301)
  const correlated = []
  for (let i = 0; i < 60; i++) {
    const z = sampleStandardNormal(rng1)
    const eps = sampleStandardNormal(rng1)
    const x = 170 + 7.2 * z
    const y = 171 + 6.9 * z + 1.8 * eps
    correlated.push({ x, y, group: z >= 0 ? 0 : 1 })
  }

  // 2. 量纲绑架反例（月收入 元 vs 工龄 年：尺度差 ~500 倍）
  const rng2 = createRng(302)
  const scaleHijack = []
  for (let i = 0; i < 60; i++) {
    const latent = sampleStandardNormal(rng2)
    const noiseX = sampleStandardNormal(rng2)
    const noiseY = sampleStandardNormal(rng2)
    // x: 月收入(元)，标准差约 2600；y: 工龄(年)，标准差约 3.2，但二者强相关 (r ≈ 0.85)
    const x = 9500 + 2200 * latent + 1200 * noiseX
    const y = 6.5 + 2.8 * latent + 1.1 * noiseY
    scaleHijack.push({ x, y, group: latent >= 0 ? 0 : 1 })
  }

  // 3. 非线性环形失败反例（同心圆双环流形：中心对称，任意线性方向方差几乎相等）
  const rng3 = createRng(303)
  const nonlinearRing = []
  for (let i = 0; i < 64; i++) {
    const isOuter = i >= 32
    const theta = ((i % 32) / 32) * 2 * Math.PI + (rng3() - 0.5) * 0.12
    const radius = (isOuter ? 4.4 : 1.7) + (rng3() - 0.5) * 0.35
    nonlinearRing.push({
      x: radius * Math.cos(theta),
      y: radius * Math.sin(theta),
      group: isOuter ? 1 : 0,
    })
  }

  return [
    {
      id: 'correlated-body',
      label: '强线性相关（身高 vs 臂展）',
      shortLabel: '强线性相关',
      xLabel: '身高 (cm)',
      yLabel: '臂展 (cm)',
      boundaryTag: '典型适用场景',
      description: '两特征量纲一致且高度正相关，第一主成分沿约 44° 方向解释超过 95% 的总方差，一维压缩几乎不损失结构。',
      points: correlated,
    },
    {
      id: 'scale-hijack',
      label: '量纲绑架反例（月收入 元 vs 工龄 年）',
      shortLabel: '量纲绑架反例',
      xLabel: '月收入 (元)',
      yLabel: '工龄 (年)',
      boundaryTag: '预处理关键反例',
      description: '两特征本身高度相关，但数值尺度相差数百倍：未标准化时第一主成分几乎完全被“月收入”轴绑架（载荷接近 [1, 0]）；切换 Z-score 标准化后才恢复均衡联合方向。',
      points: scaleHijack,
    },
    {
      id: 'nonlinear-ring',
      label: '非线性环形流形（PCA 失效边界）',
      shortLabel: '非线性失效反例',
      xLabel: '传感器坐标 x₁',
      yLabel: '传感器坐标 x₂',
      boundaryTag: '适用边界 · 线性失效',
      description: '内外两圈同心圆呈径向非线性分离，各方向方差几乎相等（λ₁ ≈ λ₂）：无论如何旋转直线投影轴，内外环都会重叠且重构误差居高不下，需要核 PCA 或非线性流形方法。',
      points: nonlinearRing,
    },
  ]
}

export const PCA_DATASETS = generatePcaDatasets()

export function getPcaDataset(datasetId) {
  return PCA_DATASETS.find((d) => d.id === datasetId) || PCA_DATASETS[0]
}

export function preparePcaData(datasetId, standardize = false) {
  const ds = getPcaDataset(datasetId)
  const n = ds.points.length
  const meanX = ds.points.reduce((s, p) => s + p.x, 0) / n
  const meanY = ds.points.reduce((s, p) => s + p.y, 0) / n
  const sdX = Math.sqrt(ds.points.reduce((s, p) => s + (p.x - meanX) ** 2, 0) / (n - 1)) || 1
  const sdY = Math.sqrt(ds.points.reduce((s, p) => s + (p.y - meanY) ** 2, 0) / (n - 1)) || 1

  const points = ds.points.map((p, idx) => ({
    index: idx,
    group: p.group,
    rawX: p.x,
    rawY: p.y,
    x: standardize ? (p.x - meanX) / sdX : p.x - meanX,
    y: standardize ? (p.y - meanY) / sdY : p.y - meanY,
  }))

  return {
    dataset: ds,
    standardize,
    meanX,
    meanY,
    sdX,
    sdY,
    scaleRatio: Math.max(sdX, sdY) / Math.max(1e-9, Math.min(sdX, sdY)),
    points,
  }
}

function computeMean2D(points) {
  const n = points.length
  if (n === 0) return { meanX: 0, meanY: 0 }
  const x0 = points[0].x
  const y0 = points[0].y
  let sumX = 0
  let sumY = 0
  let constX = true
  let constY = true
  for (const p of points) {
    if (p.x !== x0) constX = false
    if (p.y !== y0) constY = false
    sumX += p.x
    sumY += p.y
  }
  return {
    meanX: constX ? x0 : sumX / n,
    meanY: constY ? y0 : sumY / n,
  }
}

export function computePca2D(points) {
  const n = points.length
  if (n < 2) {
    return {
      cov: [[0, 0], [0, 0]],
      lambda1: 0,
      lambda2: 0,
      totalVariance: 0,
      evr1: 1,
      evr2: 0,
      v1: [1, 0],
      v2: [0, 1],
      pc1AngleDeg: 0,
    }
  }

  const { meanX, meanY } = computeMean2D(points)
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const p of points) {
    const dx = p.x - meanX
    const dy = p.y - meanY
    sxx += dx * dx
    syy += dy * dy
    sxy += dx * dy
  }
  sxx /= n - 1
  syy /= n - 1
  sxy /= n - 1

  const trace = sxx + syy
  const diff = sxx - syy
  const disc = Math.sqrt(diff * diff + 4 * sxy * sxy)
  const lambda1 = 0.5 * (trace + disc)
  const lambda2 = Math.max(0, 0.5 * (trace - disc))

  let vx, vy
  if (Math.abs(sxy) > 1e-12) {
    vx = lambda1 - syy
    vy = sxy
  } else if (sxx >= syy) {
    vx = 1
    vy = 0
  } else {
    vx = 0
    vy = 1
  }
  const norm = Math.hypot(vx, vy) || 1
  vx /= norm
  vy /= norm
  // 统一角度落在 [0, 180) 区间内，方便与滑块对齐
  if (vy < 0 || (Math.abs(vy) < 1e-12 && vx < 0)) {
    vx = -vx
    vy = -vy
  }

  const pc1AngleDeg = ((Math.atan2(vy, vx) * 180) / Math.PI + 180) % 180
  const v2 = [-vy, vx]

  return {
    cov: [
      [sxx, sxy],
      [sxy, syy],
    ],
    lambda1,
    lambda2,
    totalVariance: trace,
    evr1: trace > 0 ? lambda1 / trace : 1,
    evr2: trace > 0 ? lambda2 / trace : 0,
    v1: [vx, vy],
    v2,
    pc1AngleDeg,
  }
}

export function evaluateProjectionAngle(points, thetaDeg) {
  const rad = (thetaDeg * Math.PI) / 180
  const ux = Math.cos(rad)
  const uy = Math.sin(rad)
  const n = points.length
  const denom = Math.max(1, n - 1)
  const { meanX, meanY } = computeMean2D(points)

  let sumProjSq = 0
  let sumReconSq = 0
  const projected = points.map((p) => {
    const dx = p.x - meanX
    const dy = p.y - meanY
    const t = dx * ux + dy * uy
    const rx = meanX + t * ux
    const ry = meanY + t * uy
    const ex = dx - t * ux
    const ey = dy - t * uy
    sumProjSq += t * t
    sumReconSq += ex * ex + ey * ey
    return {
      index: p.index,
      group: p.group,
      x: p.x,
      y: p.y,
      t,
      rx,
      ry,
      residualDist: Math.hypot(ex, ey),
    }
  })

  const projectedVariance = sumProjSq / denom
  const reconstructionMse = sumReconSq / denom
  const totalVariance = projectedVariance + reconstructionMse

  return {
    thetaDeg,
    u: [ux, uy],
    projectedVariance,
    reconstructionMse,
    totalVariance,
    explainedRatio: totalVariance > 0 ? projectedVariance / totalVariance : 1,
    projected,
  }
}

export function computeAngleVarianceCurve(points, stepDeg = 5) {
  const pca = computePca2D(points)
  const [[sxx, sxy], [, syy]] = pca.cov
  const trace = pca.totalVariance
  const curve = []
  for (let deg = 0; deg <= 180; deg += stepDeg) {
    const rad = (deg * Math.PI) / 180
    const c = Math.cos(rad)
    const s = Math.sin(rad)
    const projVar = c * c * sxx + 2 * c * s * sxy + s * s * syy
    const reconMse = Math.max(0, trace - projVar)
    curve.push({
      deg,
      projectedVariance: projVar,
      reconstructionMse: reconMse,
      explainedRatio: trace > 0 ? projVar / trace : 1,
    })
  }
  return curve
}
