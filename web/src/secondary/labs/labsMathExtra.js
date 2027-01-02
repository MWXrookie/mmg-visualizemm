// 中学原理微实验室 · 扩展纯确定性数学计算引擎（蒙特卡洛收敛 / M/M/c 排队论 / 校园应急最短路）
// 全程使用确定性种子伪随机数（Mulberry32）与解析公式，无不可复现随机、无自动替学生下结论。

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v))
}

function roundTo(v, digits = 2) {
  const f = 10 ** digits
  return Math.round(v * f) / f
}

// 确定性 Mulberry32 伪随机数生成器（给定整数种子，跨平台/跨渲染 100% 一致）
export function createSeededRng(seed) {
  let a = (Math.floor(Number(seed) || 1) * 2654435761) >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ============================================================================
// 微实验 4：随机模拟与大数收敛（Monte Carlo Estimation & 1/√N Convergence）
// ============================================================================
export const MONTE_CARLO_DEFAULT_PARAMS = {
  mode: 'pi', // 'pi' | 'pond'
  n: 600,
  seed: 1,
  showMultiTrials: true,
}

export const MONTE_CARLO_PRESETS = [
  { id: 'small-n', label: '小样本剧烈波动 (N=80)', params: { n: 80, seed: 1 } },
  { id: 'mid-n', label: '常规抽样 (N=600)', params: { n: 600, seed: 1 } },
  { id: 'large-n', label: '高样本收敛 (N=3000)', params: { n: 3000, seed: 1 } },
]

// 不规则池塘极坐标边界 r(θ)（单位正方形 [0,1]×[0,1] 内以 (0.5, 0.5) 为中心）
// 解析面积：0.5 * ∫_0^{2π} r(θ)^2 dθ = π * (0.34^2 + (0.08^2 + 0.05^2 + 0.03^2) / 2) = 0.1205 * π
export function pondRadiusAtAngle(theta) {
  return (
    0.34 +
    0.08 * Math.cos(2 * theta) +
    0.05 * Math.sin(3 * theta - 0.6) +
    0.03 * Math.cos(5 * theta + 0.4)
  )
}

export const POND_EXACT_AREA_RATIO = Math.PI * (0.34 ** 2 + (0.08 ** 2 + 0.05 ** 2 + 0.03 ** 2) / 2)
export const POND_SQUARE_M2 = 10000 // 100m × 100m 校园池塘测绘区
export const POND_EXACT_AREA_M2 = POND_EXACT_AREA_RATIO * POND_SQUARE_M2

function isInsideShape(mode, x, y) {
  if (mode === 'pond') {
    const dx = x - 0.5
    const dy = y - 0.5
    const dist = Math.hypot(dx, dy)
    const theta = Math.atan2(dy, dx)
    return dist <= pondRadiusAtAngle(theta)
  }
  return x * x + y * y <= 1
}

function runSingleMonteCarloTrial(mode, n, seed, maxDisplayDots = 800) {
  const rng = createSeededRng(seed * 9973 + (mode === 'pond' ? 419 : 131))
  const scale = mode === 'pond' ? POND_SQUARE_M2 : 4
  let hits = 0
  const displayDots = []
  // 对数均匀采样的收敛轨迹检查点（确保 N=10..n 曲线平滑且节点数精简）
  const checkpointSet = new Set([10, 15, 20, 30, 40, 50, 75, 100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 4000, n])
  for (let k = 1; k <= 36; k++) {
    const pt = Math.round(10 * (n / 10) ** (k / 36))
    if (pt >= 10 && pt <= n) checkpointSet.add(pt)
  }
  const trace = []
  const dotStride = n > maxDisplayDots ? n / maxDisplayDots : 1
  let nextDotIdx = 0

  for (let i = 1; i <= n; i++) {
    const x = rng()
    const y = rng()
    const inside = isInsideShape(mode, x, y)
    if (inside) hits++

    if (i - 1 >= nextDotIdx && displayDots.length < maxDisplayDots) {
      displayDots.push({ x: roundTo(x, 4), y: roundTo(y, 4), inside })
      nextDotIdx += dotStride
    }
    if (checkpointSet.has(i)) {
      trace.push({ n: i, estimate: roundTo((scale * hits) / i, mode === 'pond' ? 1 : 4) })
    }
  }

  const estimate = (scale * hits) / n
  return { seed, hits, n, estimate, displayDots, trace }
}

export function evaluateMonteCarloState(rawParams = {}) {
  const mode = rawParams.mode === 'pond' ? 'pond' : 'pi'
  const n = Math.round(clamp(rawParams.n ?? MONTE_CARLO_DEFAULT_PARAMS.n, 50, 4000))
  const seed = Math.round(clamp(rawParams.seed ?? MONTE_CARLO_DEFAULT_PARAMS.seed, 1, 5))
  const showMultiTrials = rawParams.showMultiTrials ?? MONTE_CARLO_DEFAULT_PARAMS.showMultiTrials

  const scale = mode === 'pond' ? POND_SQUARE_M2 : 4
  const trueValue = mode === 'pond' ? POND_EXACT_AREA_M2 : Math.PI
  const trueP = trueValue / scale
  const sigma = scale * Math.sqrt(trueP * (1 - trueP))
  const ciHalfWidth = (1.96 * sigma) / Math.sqrt(n)

  const primary = runSingleMonteCarloTrial(mode, n, seed, 800)
  const extraSeeds = [((seed) % 5) + 1, ((seed + 1) % 5) + 1]
  const extraTrials = extraSeeds.map((s) => runSingleMonteCarloTrial(mode, n, s, 0))

  // 理论 ±1.96σ/√N 漏斗包络（10..4000 对数横轴采样）
  const envelope = []
  const envSteps = 44
  for (let i = 0; i <= envSteps; i++) {
    const sampleN = Math.round(10 * (4000 / 10) ** (i / envSteps))
    const half = (1.96 * sigma) / Math.sqrt(sampleN)
    envelope.push({
      n: sampleN,
      upper: roundTo(trueValue + half, mode === 'pond' ? 1 : 4),
      lower: roundTo(trueValue - half, mode === 'pond' ? 1 : 4),
      half: roundTo(half, mode === 'pond' ? 1 : 4),
    })
  }

  // 池塘边界多边形点（供 SVG 渲染）
  const pondOutline = []
  if (mode === 'pond') {
    for (let i = 0; i < 96; i++) {
      const theta = (2 * Math.PI * i) / 96
      const r = pondRadiusAtAngle(theta)
      pondOutline.push({
        x: roundTo(0.5 + r * Math.cos(theta), 4),
        y: roundTo(0.5 + r * Math.sin(theta), 4),
      })
    }
  }

  const digits = mode === 'pond' ? 1 : 4
  const absError = Math.abs(primary.estimate - trueValue)
  const relErrorPct = (absError / trueValue) * 100

  return {
    params: { mode, n, seed, showMultiTrials },
    trueValue: roundTo(trueValue, digits),
    trueValueExact: trueValue,
    sigma: roundTo(sigma, digits),
    ciHalfWidth: roundTo(ciHalfWidth, digits),
    ciHalfWidthExact: ciHalfWidth,
    quadrupleN: n * 4,
    primary: {
      seed: primary.seed,
      hits: primary.hits,
      n: primary.n,
      hitRatePct: roundTo((primary.hits / primary.n) * 100, 1),
      estimate: roundTo(primary.estimate, digits),
      estimateExact: primary.estimate,
      absError: roundTo(absError, digits),
      relErrorPct: roundTo(relErrorPct, 2),
      displayDots: primary.displayDots,
      trace: primary.trace,
    },
    extraTrials: extraTrials.map((t) => ({
      seed: t.seed,
      estimate: roundTo(t.estimate, digits),
      trace: t.trace,
    })),
    envelope,
    pondOutline,
  }
}

// ============================================================================
// 微实验 5：食堂窗口排队与利用率拐点（M/M/c Erlang-C & 60 分钟演化）
// ============================================================================
export const QUEUEING_DEFAULT_PARAMS = {
  lambda: 6.6, // 到达率（人/分钟）
  mu: 2.5,     // 单窗口服务率（人/分钟）
  c: 3,        // 开放窗口数（1..4）
}

export const QUEUEING_PRESETS = [
  { id: 'calm', label: '平峰舒适 (ρ≈56%)', params: { lambda: 4.2, mu: 2.5, c: 3 } },
  { id: 'knee', label: '临界拐点 (ρ≈88%)', params: { lambda: 6.6, mu: 2.5, c: 3 } },
  { id: 'overload', label: '过载积压 (ρ≥105%)', params: { lambda: 8.2, mu: 2.5, c: 3 } },
  { id: 'add-window', label: '增开 1 个窗口对照', params: { lambda: 6.6, mu: 2.5, c: 4 } },
]

function factorial(n) {
  let res = 1
  for (let i = 2; i <= n; i++) res *= i
  return res
}

// 精确 M/M/c Erlang-C 稳态解析公式
export function computeMMcMetrics(lambda, mu, c) {
  const capacity = c * mu
  const rho = lambda / capacity
  if (
    !Number.isFinite(lambda) || !Number.isFinite(mu) || !Number.isFinite(c) ||
    lambda < 0 || mu <= 0 || c < 1 || !Number.isInteger(c) || rho >= 1
  ) {
    return {
      stable: false,
      rho,
      capacity,
      pWait: 1,
      lq: Infinity,
      wq: Infinity,
      w: Infinity,
      driftPerMin: lambda - capacity,
    }
  }
  if (lambda === 0) {
    return {
      stable: true,
      rho: 0,
      capacity,
      pWait: 0,
      lq: 0,
      wq: 0,
      w: 1 / mu,
      driftPerMin: 0,
    }
  }
  const a = lambda / mu // offered load
  let sum = 0
  for (let k = 0; k < c; k++) {
    sum += (a ** k) / factorial(k)
  }
  const tail = (a ** c) / (factorial(c) * (1 - rho))
  const p0 = 1 / (sum + tail)
  const pWait = tail * p0
  const lq = (pWait * rho) / (1 - rho)
  const wq = lq / lambda
  const w = wq + 1 / mu
  return {
    stable: true,
    rho,
    capacity,
    pWait,
    lq,
    wq,
    w,
    driftPerMin: 0,
  }
}

// 确定性 60 分钟离散事件队列仿真（基于固定种子的指数到达/服务时间，100% 可复现）
function simulateQueueTimeline(lambda, mu, c, minutes = 60) {
  const rng = createSeededRng(20261231)
  const expRand = (rate) => -Math.log(Math.max(1e-9, 1 - rng())) / rate

  // 预先生成 [0, minutes] 内全部到达时刻
  const arrivals = []
  let t = expRand(lambda)
  while (t <= minutes) {
    arrivals.push(t)
    t += expRand(lambda)
  }

  // c 个窗口各自下一次空闲时刻
  const serverFree = new Array(c).fill(0)
  // 记录每位顾客进入队列的时刻与开始服务的时刻（用于 O(N) 统计每分钟队列长度）
  const queueIntervals = []
  let totalWait = 0

  for (const arrT of arrivals) {
    // 找最早空闲的窗口
    let bestIdx = 0
    for (let i = 1; i < c; i++) {
      if (serverFree[i] < serverFree[bestIdx]) bestIdx = i
    }
    const startService = Math.max(arrT, serverFree[bestIdx])
    const wait = startService - arrT
    const serviceDur = expRand(mu)
    serverFree[bestIdx] = startService + serviceDur
    totalWait += wait
    if (wait > 1e-6) {
      queueIntervals.push([arrT, startService])
    }
  }

  const timeline = []
  let peakQueue = 0
  for (let m = 0; m <= minutes; m++) {
    let qLen = 0
    for (let i = 0; i < queueIntervals.length; i++) {
      const [s, e] = queueIntervals[i]
      if (s <= m && e > m) qLen++
    }
    if (qLen > peakQueue) peakQueue = qLen
    timeline.push({ minute: m, queueLength: qLen })
  }

  return {
    timeline,
    peakQueue,
    endQueue: timeline[timeline.length - 1].queueLength,
    totalArrivals: arrivals.length,
    simAvgWait: arrivals.length > 0 ? roundTo(totalWait / arrivals.length, 2) : 0,
  }
}

export function evaluateQueueingState(rawParams = {}) {
  const lambda = roundTo(clamp(rawParams.lambda ?? QUEUEING_DEFAULT_PARAMS.lambda, 1.0, 12.0), 1)
  const mu = roundTo(clamp(rawParams.mu ?? QUEUEING_DEFAULT_PARAMS.mu, 1.5, 5.0), 1)
  const c = Math.round(clamp(rawParams.c ?? QUEUEING_DEFAULT_PARAMS.c, 1, 4))

  const metrics = computeMMcMetrics(lambda, mu, c)
  const plusOneMetrics = c < 4 ? computeMMcMetrics(lambda, mu, c + 1) : null

  // 曲棍球棒曲线：采样 ρ ∈ [0.05, 0.96]
  const curve = []
  const plusOneCurve = []
  const curvePoints = 48
  for (let i = 0; i <= curvePoints; i++) {
    const rhoProbe = 0.05 + ((0.96 - 0.05) * i) / curvePoints
    const lamProbe = rhoProbe * c * mu
    const m = computeMMcMetrics(lamProbe, mu, c)
    curve.push({
      rho: roundTo(rhoProbe, 3),
      rhoPct: roundTo(rhoProbe * 100, 1),
      wq: roundTo(m.wq, 3),
      lq: roundTo(m.lq, 2),
    })
    if (c < 4) {
      // 同等到达率下多开 1 个窗口的对照曲线
      const mNext = computeMMcMetrics(lamProbe, mu, c + 1)
      plusOneCurve.push({
        rhoBase: roundTo(rhoProbe, 3),
        wq: roundTo(mNext.wq, 3),
      })
    }
  }

  // 典型拐点对比：ρ=80% 与 ρ=95% 的等待时间倍数
  const at80 = computeMMcMetrics(0.8 * c * mu, mu, c)
  const at95 = computeMMcMetrics(0.95 * c * mu, mu, c)
  const kneeRatio = at80.wq > 0 ? roundTo(at95.wq / at80.wq, 1) : 0

  const sim = simulateQueueTimeline(lambda, mu, c, 60)

  let status = { code: 'calm', label: '平峰顺畅（ρ < 75%）', tone: 'good' }
  if (!metrics.stable) {
    status = Math.abs(metrics.rho - 1) < 1e-6
      ? { code: 'critical', label: '临界状态（ρ = 100%，长期无稳定平均队长，队列会随机起伏）', tone: 'danger' }
      : { code: 'overload', label: '过载失稳（ρ > 100%，队列持续积压）', tone: 'danger' }
  } else if (metrics.rho >= 0.85) {
    status = { code: 'knee', label: '临界拐点区（ρ ≥ 85%，微增客流即排队暴涨）', tone: 'warn' }
  } else if (metrics.rho >= 0.75) {
    status = { code: 'busy', label: '繁忙攀升区（75% ≤ ρ < 85%）', tone: 'info' }
  }

  return {
    params: { lambda, mu, c },
    capacity: roundTo(metrics.capacity, 2),
    rho: roundTo(metrics.rho, 4),
    rhoPct: roundTo(metrics.rho * 100, 1),
    stable: metrics.stable,
    pWaitPct: roundTo(metrics.pWait * 100, 1),
    wq: metrics.stable ? roundTo(metrics.wq, 2) : null,
    w: metrics.stable ? roundTo(metrics.w, 2) : null,
    lq: metrics.stable ? roundTo(metrics.lq, 1) : null,
    driftPerMin: roundTo(metrics.driftPerMin, 2),
    plusOneWq: plusOneMetrics && plusOneMetrics.stable ? roundTo(plusOneMetrics.wq, 2) : null,
    plusOneRhoPct: plusOneMetrics ? roundTo(plusOneMetrics.rho * 100, 1) : null,
    kneeCompare: {
      wq80: roundTo(at80.wq, 2),
      wq95: roundTo(at95.wq, 2),
      ratio: kneeRatio,
    },
    status,
    curve,
    plusOneCurve,
    timeline: sim.timeline,
    simSummary: {
      peakQueue: sim.peakQueue,
      endQueue: sim.endQueue,
      totalArrivals: sim.totalArrivals,
      simAvgWait: sim.simAvgWait,
    },
  }
}

// ============================================================================
// 微实验 6：校园应急路径与网络瓶颈（Dijkstra 最短路 & 断路韧性）
// ============================================================================
export const NETWORK_NODES = [
  { id: 'gate', label: '校门', x: 74, y: 192 },
  { id: 'teachA', label: '教学楼A', x: 196, y: 86 },
  { id: 'teachB', label: '教学楼B', x: 202, y: 298 },
  { id: 'field', label: '操场', x: 334, y: 66 },
  { id: 'canteen', label: '食堂', x: 330, y: 192 },
  { id: 'library', label: '图书馆', x: 340, y: 318 },
  { id: 'dorm', label: '宿舍区', x: 478, y: 102 },
  { id: 'clinic', label: '医务室', x: 476, y: 286 },
  { id: 'depot', label: '应急仓库', x: 576, y: 192 },
]

export const NETWORK_EDGES = [
  { id: 'e1', from: 'gate', to: 'teachA', baseTime: 3, name: '北林荫道' },
  { id: 'e2', from: 'gate', to: 'canteen', baseTime: 4, name: '中心主干道' },
  { id: 'e3', from: 'gate', to: 'teachB', baseTime: 3, name: '南侧步道' },
  { id: 'e4', from: 'teachA', to: 'field', baseTime: 3, name: '操场西路' },
  { id: 'e5', from: 'teachA', to: 'canteen', baseTime: 2, name: '教学连廊' },
  { id: 'e6', from: 'teachB', to: 'canteen', baseTime: 3, name: '食堂南街' },
  { id: 'e7', from: 'teachB', to: 'library', baseTime: 2, name: '书香小径' },
  { id: 'e8', from: 'field', to: 'canteen', baseTime: 4, name: '体育馆道' },
  { id: 'e9', from: 'field', to: 'dorm', baseTime: 3, name: '宿舍北路' },
  { id: 'e10', from: 'canteen', to: 'dorm', baseTime: 4, name: '食堂东坡' },
  { id: 'e11', from: 'canteen', to: 'clinic', baseTime: 3, name: '医务捷径' },
  { id: 'e12', from: 'library', to: 'clinic', baseTime: 3, name: '静湖步道' },
  { id: 'e13', from: 'dorm', to: 'depot', baseTime: 3, name: '东区通道' },
  { id: 'e14', from: 'clinic', to: 'depot', baseTime: 2, name: '应急直通车' },
]

export const NETWORK_DEFAULT_STATE = {
  origin: 'gate',
  destination: 'depot',
  edgeStates: {}, // edgeId -> 'normal' | 'congested' | 'blocked'
}

export const NETWORK_PRESETS = [
  { id: 'normal', label: '正常畅通', state: { origin: 'gate', destination: 'depot', edgeStates: {} } },
  {
    id: 'main-closed',
    label: '主干道封闭绕行',
    state: { origin: 'gate', destination: 'depot', edgeStates: { e2: 'blocked', e11: 'blocked' } },
  },
  {
    id: 'lunch-jam',
    label: '午高峰食堂拥堵',
    state: {
      origin: 'gate',
      destination: 'depot',
      edgeStates: { e2: 'congested', e5: 'congested', e6: 'congested', e10: 'congested', e11: 'congested' },
    },
  },
  {
    id: 'storm-cut',
    label: '暴雨多点中断',
    state: {
      origin: 'gate',
      destination: 'depot',
      edgeStates: { e2: 'blocked', e6: 'blocked', e11: 'blocked', e12: 'blocked' },
    },
  },
]

export function cycleEdgeState(current = 'normal') {
  if (current === 'normal') return 'congested'
  if (current === 'congested') return 'blocked'
  return 'normal'
}

export function runDijkstra(origin, destination, edgeStates = {}, forbiddenEdgeIds = new Set()) {
  const dist = new Map()
  const prevNode = new Map()
  const prevEdge = new Map()
  const visited = new Set()

  for (const node of NETWORK_NODES) dist.set(node.id, Infinity)
  dist.set(origin, 0)

  while (visited.size < NETWORK_NODES.length) {
    let u = null
    let best = Infinity
    for (const node of NETWORK_NODES) {
      if (!visited.has(node.id) && dist.get(node.id) < best) {
        best = dist.get(node.id)
        u = node.id
      }
    }
    if (u === null || best === Infinity) break
    visited.add(u)
    if (u === destination) break

    for (const edge of NETWORK_EDGES) {
      if (forbiddenEdgeIds.has(edge.id)) continue
      const st = edgeStates[edge.id] || 'normal'
      if (st === 'blocked') continue
      const neighbor = edge.from === u ? edge.to : edge.to === u ? edge.from : null
      if (!neighbor || visited.has(neighbor)) continue
      const weight = st === 'congested' ? edge.baseTime * 2 : edge.baseTime
      const cand = best + weight
      if (cand < dist.get(neighbor)) {
        dist.set(neighbor, cand)
        prevNode.set(neighbor, u)
        prevEdge.set(neighbor, edge.id)
      }
    }
  }

  const totalTime = dist.get(destination)
  if (!Number.isFinite(totalTime)) {
    return { reachable: false, totalTime: Infinity, nodes: [], edgeIds: [] }
  }

  const nodes = []
  const edgeIds = []
  let cur = destination
  while (cur) {
    nodes.unshift(cur)
    const eId = prevEdge.get(cur)
    if (eId) edgeIds.unshift(eId)
    cur = prevNode.get(cur)
  }
  return { reachable: true, totalTime, nodes, edgeIds }
}

export function evaluateNetworkState(rawState = {}) {
  const validNodeIds = new Set(NETWORK_NODES.map((n) => n.id))
  const origin = validNodeIds.has(rawState.origin) ? rawState.origin : NETWORK_DEFAULT_STATE.origin
  let destination = validNodeIds.has(rawState.destination) ? rawState.destination : NETWORK_DEFAULT_STATE.destination
  if (destination === origin) {
    destination = origin === 'depot' ? 'gate' : 'depot'
  }
  const edgeStates = {}
  for (const edge of NETWORK_EDGES) {
    const st = rawState.edgeStates?.[edge.id]
    edgeStates[edge.id] = st === 'congested' || st === 'blocked' ? st : 'normal'
  }

  const baseline = runDijkstra(origin, destination, {})
  const shortest = runDijkstra(origin, destination, edgeStates)

  // 次优备选路径：逐一禁用当前最短路上的每条边，取最优无环替代路径
  let alternate = null
  let bottleneck = null

  if (shortest.reachable) {
    let bestAlt = null
    let worstImpact = -1
    let worstEdge = null
    let disconnectsOnCut = false

    for (const edgeId of shortest.edgeIds) {
      const alt = runDijkstra(origin, destination, edgeStates, new Set([edgeId]))
      if (alt.reachable) {
        if (!bestAlt || alt.totalTime < bestAlt.totalTime) {
          bestAlt = alt
        }
        const penalty = alt.totalTime - shortest.totalTime
        if (!disconnectsOnCut && penalty > worstImpact) {
          worstImpact = penalty
          worstEdge = edgeId
        }
      } else {
        disconnectsOnCut = true
        worstImpact = Infinity
        worstEdge = edgeId
      }
    }

    alternate = bestAlt
    if (worstEdge) {
      const edgeObj = NETWORK_EDGES.find((e) => e.id === worstEdge)
      bottleneck = {
        edgeId: worstEdge,
        name: edgeObj?.name || worstEdge,
        disconnects: disconnectsOnCut,
        penalty: disconnectsOnCut ? null : worstImpact,
      }
    }
  }

  const edgesWithMeta = NETWORK_EDGES.map((edge) => {
    const state = edgeStates[edge.id]
    const currentTime = state === 'blocked' ? null : state === 'congested' ? edge.baseTime * 2 : edge.baseTime
    return {
      ...edge,
      state,
      currentTime,
      onShortest: shortest.reachable && shortest.edgeIds.includes(edge.id),
      onAlternate: Boolean(alternate?.reachable && alternate.edgeIds.includes(edge.id)),
    }
  })

  const blockedEdges = edgesWithMeta.filter((e) => e.state === 'blocked')
  const congestedEdges = edgesWithMeta.filter((e) => e.state === 'congested')
  const timeDelta = shortest.reachable && baseline.reachable ? shortest.totalTime - baseline.totalTime : null

  return {
    origin,
    destination,
    edgeStates,
    nodes: NETWORK_NODES,
    edges: edgesWithMeta,
    baseline,
    shortest,
    alternate,
    bottleneck,
    timeDelta,
    blockedCount: blockedEdges.length,
    congestedCount: congestedEdges.length,
    blockedNames: blockedEdges.map((e) => e.name),
  }
}
