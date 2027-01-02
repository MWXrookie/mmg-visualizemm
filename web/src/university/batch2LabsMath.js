/**
 * 第二批 3 个深度建模实验室纯算法与数值内核（零外部依赖、可复现、可单元测试）
 * - K-Means 聚类实验室（kmeans）
 * - 动态规划实验室（dynamic-programming）
 * - 最短路 Dijkstra 与负权反例实验室（shortest-path）
 */

/* ============================================================================
 * 0. 通用确定性随机数（Mulberry32）与数值工具
 * ========================================================================== */

export function createSeededRng(seed = 42) {
  let a = (Number(seed) >>> 0) || 1
  return function next() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function roundTo(value, digits = 3) {
  if (!Number.isFinite(value)) return value
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

/* ============================================================================
 * 1. K-Means 聚类实验室（kmeans）
 * ========================================================================== */

export const KMEANS_DATASETS = {
  compact: {
    id: 'compact',
    label: '紧凑三群（标准情形）',
    xLabel: '周到访频次（次）',
    yLabel: '单次停留时长（分钟）',
    description: '三组球形分布的校园自习室使用记录，用于观察分配步与质心更新步的收敛过程及初始质心敏感性。',
    defaultK: 3,
    defaultStandardize: false,
    points: [
      // 群体 A（低频短时）
      { id: 'p01', x: 1.8, y: 2.1, group: 0 },
      { id: 'p02', x: 2.3, y: 2.8, group: 0 },
      { id: 'p03', x: 2.9, y: 1.9, group: 0 },
      { id: 'p04', x: 1.5, y: 3.1, group: 0 },
      { id: 'p05', x: 2.6, y: 3.3, group: 0 },
      { id: 'p06', x: 3.2, y: 2.6, group: 0 },
      { id: 'p07', x: 2.0, y: 1.5, group: 0 },
      { id: 'p08', x: 2.7, y: 2.4, group: 0 },
      // 群体 B（中频长时）
      { id: 'p09', x: 5.1, y: 7.4, group: 1 },
      { id: 'p10', x: 5.7, y: 8.1, group: 1 },
      { id: 'p11', x: 4.8, y: 8.5, group: 1 },
      { id: 'p12', x: 6.1, y: 7.6, group: 1 },
      { id: 'p13', x: 5.4, y: 6.9, group: 1 },
      { id: 'p14', x: 4.6, y: 7.7, group: 1 },
      { id: 'p15', x: 6.3, y: 8.4, group: 1 },
      { id: 'p16', x: 5.5, y: 7.9, group: 1 },
      // 群体 C（高频中时）
      { id: 'p17', x: 8.1, y: 3.2, group: 2 },
      { id: 'p18', x: 8.7, y: 2.6, group: 2 },
      { id: 'p19', x: 7.8, y: 3.9, group: 2 },
      { id: 'p20', x: 9.1, y: 3.5, group: 2 },
      { id: 'p21', x: 8.4, y: 2.2, group: 2 },
      { id: 'p22', x: 7.5, y: 2.8, group: 2 },
      { id: 'p23', x: 8.9, y: 4.1, group: 2 },
      { id: 'p24', x: 8.3, y: 3.4, group: 2 },
    ],
  },
  unscaled: {
    id: 'unscaled',
    label: '量纲未标准化反例',
    xLabel: '月购书册数（1~15 册）',
    yLabel: '年度学习支出（2000~10500 元）',
    description: '横轴范围 1~15，纵轴范围 2000~10500（相差近千倍）。未标准化时，欧氏距离被纵轴支配，购书量截然不同的两类低支出群体被按支出高度横切混在一起；开启 Z-Score 标准化后三群立刻清晰分离。',
    defaultK: 3,
    defaultStandardize: false,
    points: [
      // 群体 0：低购书、中低支出（x ~ 2, y ∈ [2200, 4000]）
      { id: 'u01', x: 1.6, y: 2200, group: 0 },
      { id: 'u02', x: 2.0, y: 2600, group: 0 },
      { id: 'u03', x: 2.3, y: 3000, group: 0 },
      { id: 'u04', x: 1.8, y: 3400, group: 0 },
      { id: 'u05', x: 2.2, y: 3700, group: 0 },
      { id: 'u06', x: 2.5, y: 4000, group: 0 },
      // 群体 1：高购书、中低支出（x ~ 14, y ∈ [2300, 4100]）
      { id: 'u07', x: 13.5, y: 2300, group: 1 },
      { id: 'u08', x: 14.0, y: 2700, group: 1 },
      { id: 'u09', x: 14.3, y: 3100, group: 1 },
      { id: 'u10', x: 13.7, y: 3500, group: 1 },
      { id: 'u11', x: 14.1, y: 3800, group: 1 },
      { id: 'u12', x: 14.5, y: 4100, group: 1 },
      // 群体 2：中购书、高支出（x ~ 8, y ∈ [8800, 9600]）
      { id: 'u13', x: 7.6, y: 8800, group: 2 },
      { id: 'u14', x: 8.0, y: 9000, group: 2 },
      { id: 'u15', x: 8.3, y: 9200, group: 2 },
      { id: 'u16', x: 7.8, y: 9350, group: 2 },
      { id: 'u17', x: 8.1, y: 9500, group: 2 },
      { id: 'u18', x: 8.4, y: 9650, group: 2 },
    ],
  },
  crescent: {
    id: 'crescent',
    label: '非球形双月牙反例',
    xLabel: '特征 X₁',
    yLabel: '特征 X₂',
    description: '两个交错的弧形流形。K-Means 只能用线性垂直平分线切分空间，无法按弧形边界正确分离，提示需换用 DBSCAN 或谱聚类。',
    defaultK: 2,
    defaultStandardize: false,
    points: [
      // 上月牙
      { id: 'c01', x: 1.5, y: 5.0, group: 0 },
      { id: 'c02', x: 2.0, y: 6.4, group: 0 },
      { id: 'c03', x: 2.9, y: 7.5, group: 0 },
      { id: 'c04', x: 4.1, y: 8.1, group: 0 },
      { id: 'c05', x: 5.4, y: 8.0, group: 0 },
      { id: 'c06', x: 6.5, y: 7.2, group: 0 },
      { id: 'c07', x: 7.2, y: 6.0, group: 0 },
      { id: 'c08', x: 7.4, y: 4.7, group: 0 },
      // 下月牙
      { id: 'c09', x: 3.4, y: 5.3, group: 1 },
      { id: 'c10', x: 3.8, y: 4.0, group: 1 },
      { id: 'c11', x: 4.6, y: 2.9, group: 1 },
      { id: 'c12', x: 5.8, y: 2.3, group: 1 },
      { id: 'c13', x: 7.1, y: 2.4, group: 1 },
      { id: 'c14', x: 8.2, y: 3.1, group: 1 },
      { id: 'c15', x: 8.9, y: 4.3, group: 1 },
      { id: 'c16', x: 9.1, y: 5.5, group: 1 },
    ],
  },
}

function toFiniteCoord(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function filterValidPoints(points) {
  if (!Array.isArray(points)) {
    return { valid: [], dropped: 0 }
  }
  const valid = []
  let dropped = 0
  for (const p of points) {
    if (!p || typeof p !== 'object') {
      dropped += 1
      continue
    }
    const x = toFiniteCoord(p.x)
    const y = toFiniteCoord(p.y)
    if (x === null || y === null) {
      dropped += 1
      continue
    }
    valid.push({ ...p, x, y })
  }
  return { valid, dropped }
}

export function standardizePoints(points) {
  const warnings = []
  const { valid, dropped } = filterValidPoints(points)
  if (dropped > 0) {
    warnings.push(`已忽略 ${dropped} 个含 NaN/Infinity/null/空值/布尔值等非法坐标的样本点。`)
  }
  if (valid.length === 0) {
    return { points: [], meanX: 0, meanY: 0, stdX: 1, stdY: 1, warnings }
  }
  const n = valid.length
  const meanX = valid.reduce((s, p) => s + p.x, 0) / n
  const meanY = valid.reduce((s, p) => s + p.y, 0) / n
  const varX = valid.reduce((s, p) => s + (p.x - meanX) ** 2, 0) / n
  const varY = valid.reduce((s, p) => s + (p.y - meanY) ** 2, 0) / n
  const stdX = Math.sqrt(varX) > 1e-9 ? Math.sqrt(varX) : 1
  const stdY = Math.sqrt(varY) > 1e-9 ? Math.sqrt(varY) : 1
  return {
    points: valid.map((p) => ({
      ...p,
      rawX: p.x,
      rawY: p.y,
      x: (p.x - meanX) / stdX,
      y: (p.y - meanY) / stdY,
    })),
    meanX,
    meanY,
    stdX,
    stdY,
    warnings,
  }
}

function sqDist(a, b) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy
}

export function initCentroidsRandom(points, k, seed = 42) {
  const rng = createSeededRng(seed)
  const indices = points.map((_, i) => i)
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[indices[i], indices[j]] = [indices[j], indices[i]]
  }
  return indices.slice(0, k).map((idx) => ({ x: points[idx].x, y: points[idx].y }))
}

export function initCentroidsKMeansPP(points, k, seed = 42) {
  const rng = createSeededRng(seed)
  const centroids = []
  const firstIdx = Math.floor(rng() * points.length)
  centroids.push({ x: points[firstIdx].x, y: points[firstIdx].y })

  while (centroids.length < k) {
    const distances = points.map((p) => {
      let minD = Infinity
      for (const c of centroids) {
        const d = sqDist(p, c)
        if (d < minD) minD = d
      }
      return minD
    })
    const total = distances.reduce((s, d) => s + d, 0)
    if (total <= 1e-12) {
      const fallbackIdx = centroids.length % points.length
      centroids.push({ x: points[fallbackIdx].x, y: points[fallbackIdx].y })
      continue
    }
    let threshold = rng() * total
    let chosen = points.length - 1
    for (let i = 0; i < distances.length; i++) {
      threshold -= distances[i]
      if (threshold <= 0) {
        chosen = i
        break
      }
    }
    centroids.push({ x: points[chosen].x, y: points[chosen].y })
  }
  return centroids
}

/**
 * 刻意构造一个“局部坏解”初始质心（把多个质心挤在同一个真实簇内），
 * 用于与 K-Means++ 形成清晰对照。
 */
export function initCentroidsClusteredTrap(points, k) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  return sorted.slice(0, k).map((p) => ({ x: p.x, y: p.y }))
}

function assignPointsToCentroids(points, centroids) {
  const assignments = new Array(points.length)
  let sse = 0
  for (let i = 0; i < points.length; i++) {
    let bestC = 0
    let bestD = Infinity
    for (let c = 0; c < centroids.length; c++) {
      const d = sqDist(points[i], centroids[c])
      if (d < bestD) {
        bestD = d
        bestC = c
      }
    }
    assignments[i] = bestC
    sse += bestD
  }
  return { assignments, sse }
}

export function runKMeansTrace({
  points,
  k = 3,
  initMethod = 'kmeans++',
  seed = 42,
  customCentroids = null,
  standardize = false,
  maxIter = 20,
} = {}) {
  const warnings = []
  const { valid: finitePoints, dropped } = filterValidPoints(points)
  if (dropped > 0) {
    warnings.push(`已忽略 ${dropped} 个含 NaN/Infinity/null/空值/布尔值等非法坐标的样本点。`)
  }
  points = finitePoints
  if (points.length === 0) {
    warnings.push('样本点为空，无法执行 K-Means 聚类。')
    return {
      valid: false,
      warnings,
      steps: [],
      finalSSE: 0,
      iterations: 0,
      converged: false,
      clusterCounts: [],
      scaling: { standardized: false, meanX: 0, meanY: 0, stdX: 1, stdY: 1 },
    }
  }

  let effectiveK = Math.floor(Number(k))
  if (!Number.isFinite(effectiveK) || effectiveK < 1) {
    warnings.push('簇数 K 必须至少为 1，已自动修正为 1。')
    effectiveK = 1
  }
  if (effectiveK > points.length) {
    warnings.push(`簇数 K（${effectiveK}）超过样本量（${points.length}），已截断为样本量。`)
    effectiveK = points.length
  }

  const scaling = standardize
    ? { standardized: true, ...standardizePoints(points) }
    : {
        standardized: false,
        points: points.map((p) => ({ ...p, rawX: p.x, rawY: p.y })),
        meanX: 0,
        meanY: 0,
        stdX: 1,
        stdY: 1,
      }
  const workPoints = scaling.points

  const toWorkSpace = (c) =>
    standardize
      ? { x: (c.x - scaling.meanX) / scaling.stdX, y: (c.y - scaling.meanY) / scaling.stdY }
      : { x: c.x, y: c.y }

  const toRawSpace = (c) =>
    standardize
      ? { x: c.x * scaling.stdX + scaling.meanX, y: c.y * scaling.stdY + scaling.meanY }
      : { x: c.x, y: c.y }

  let centroids
  if (Array.isArray(customCentroids) && customCentroids.length === effectiveK) {
    centroids = customCentroids.map(toWorkSpace)
  } else if (initMethod === 'random') {
    centroids = initCentroidsRandom(workPoints, effectiveK, seed)
  } else if (initMethod === 'trap') {
    centroids = initCentroidsClusteredTrap(workPoints, effectiveK)
  } else {
    centroids = initCentroidsKMeansPP(workPoints, effectiveK, seed)
  }

  const steps = []
  let prevAssignments = null
  let converged = false
  let iterations = 0
  let emptyClusterHandled = false

  steps.push({
    stepIndex: 0,
    iter: 0,
    phase: 'init',
    centroids: centroids.map((c) => ({ ...c })),
    rawCentroids: centroids.map(toRawSpace),
    prevCentroids: null,
    prevRawCentroids: null,
    assignments: new Array(workPoints.length).fill(-1),
    changedIndices: [],
    sse: null,
    maxShift: 0,
    note:
      Array.isArray(customCentroids) && customCentroids.length === effectiveK
        ? '使用画布上手动指定的初始质心。'
        : initMethod === 'kmeans++'
          ? '按 K-Means++ 距离平方加权策略选出初始质心，尽量拉开初始间距。'
          : initMethod === 'trap'
            ? '对照反例：初始质心全部落在左侧局部区域，演示陷入局部坏解的风险。'
            : `按随机种子 #${seed} 抽取 ${effectiveK} 个样本点作为初始质心。`,
  })

  for (let iter = 1; iter <= maxIter; iter++) {
    iterations = iter
    const { assignments, sse } = assignPointsToCentroids(workPoints, centroids)
    const changedIndices = []
    if (prevAssignments) {
      for (let i = 0; i < assignments.length; i++) {
        if (assignments[i] !== prevAssignments[i]) changedIndices.push(i)
      }
    } else {
      for (let i = 0; i < assignments.length; i++) changedIndices.push(i)
    }

    steps.push({
      stepIndex: steps.length,
      iter,
      phase: 'assign',
      centroids: centroids.map((c) => ({ ...c })),
      rawCentroids: centroids.map(toRawSpace),
      prevCentroids: null,
      prevRawCentroids: null,
      assignments: [...assignments],
      changedIndices,
      sse: roundTo(sse, 4),
      maxShift: 0,
      note:
        iter === 1
          ? `第 1 轮分配步：将全部 ${workPoints.length} 个点归入距离最近的质心，当前 SSE = ${roundTo(sse, 2)}。`
          : changedIndices.length === 0
            ? `第 ${iter} 轮分配步：所有点的簇归属均未变化，算法已收敛（SSE = ${roundTo(sse, 2)}）。`
            : `第 ${iter} 轮分配步：有 ${changedIndices.length} 个点切换了所属簇，当前 SSE = ${roundTo(sse, 2)}。`,
    })

    if (iter > 1 && changedIndices.length === 0) {
      converged = true
      break
    }

    // 更新步：重算每个簇的质心
    const prevCentroids = centroids.map((c) => ({ ...c }))
    const nextCentroids = []
    let maxShift = 0

    for (let c = 0; c < effectiveK; c++) {
      let sumX = 0
      let sumY = 0
      let count = 0
      for (let i = 0; i < workPoints.length; i++) {
        if (assignments[i] === c) {
          sumX += workPoints[i].x
          sumY += workPoints[i].y
          count++
        }
      }
      if (count === 0) {
        // 空簇处理：选取当前距离所有质心最远的点作为新质心
        emptyClusterHandled = true
        let farIdx = 0
        let farD = -1
        for (let i = 0; i < workPoints.length; i++) {
          const d = sqDist(workPoints[i], prevCentroids[assignments[i]])
          if (d > farD) {
            farD = d
            farIdx = i
          }
        }
        nextCentroids.push({ x: workPoints[farIdx].x, y: workPoints[farIdx].y })
      } else {
        nextCentroids.push({ x: sumX / count, y: sumY / count })
      }
      const shift = Math.sqrt(sqDist(prevCentroids[c], nextCentroids[c]))
      if (shift > maxShift) maxShift = shift
    }

    const updated = assignPointsToCentroids(workPoints, nextCentroids)
    steps.push({
      stepIndex: steps.length,
      iter,
      phase: 'update',
      centroids: nextCentroids.map((c) => ({ ...c })),
      rawCentroids: nextCentroids.map(toRawSpace),
      prevCentroids,
      prevRawCentroids: prevCentroids.map(toRawSpace),
      assignments: [...assignments],
      changedIndices: [],
      sse: roundTo(updated.sse, 4),
      maxShift: roundTo(maxShift, 5),
      note:
        maxShift < 1e-5
          ? `第 ${iter} 轮更新步：质心位置不再移动（最大位移 < 10⁻⁵），迭代收敛。`
          : `第 ${iter} 轮更新步：各质心移至簇内均值位置（最大位移 ${roundTo(maxShift, 3)}），SSE 降至 ${roundTo(updated.sse, 2)}。`,
    })

    centroids = nextCentroids
    prevAssignments = assignments

    if (maxShift < 1e-5) {
      converged = true
      break
    }
  }

  const lastStep = steps[steps.length - 1]
  const clusterCounts = new Array(effectiveK).fill(0)
  for (const c of lastStep.assignments) {
    if (c >= 0 && c < effectiveK) clusterCounts[c]++
  }

  return {
    valid: true,
    warnings,
    k: effectiveK,
    initMethod,
    seed,
    standardize,
    scaling,
    steps,
    finalSSE: lastStep.sse ?? 0,
    finalAssignments: lastStep.assignments,
    finalCentroids: lastStep.centroids,
    finalRawCentroids: lastStep.rawCentroids,
    iterations,
    converged,
    emptyClusterHandled,
    clusterCounts,
  }
}

export function runKMeansMultiTrial({
  points,
  k = 3,
  initMethod = 'random',
  baseSeed = 11,
  trials = 8,
  standardize = false,
} = {}) {
  const count = Math.max(1, Math.min(20, Math.floor(trials)))
  const runs = []
  for (let t = 0; t < count; t++) {
    const seed = baseSeed + t * 17
    const res = runKMeansTrace({ points, k, initMethod, seed, standardize })
    runs.push({
      trial: t + 1,
      seed,
      finalSSE: res.finalSSE,
      iterations: res.iterations,
      converged: res.converged,
      clusterCounts: res.clusterCounts,
      rawCentroids: res.finalRawCentroids,
      assignments: res.finalAssignments,
    })
  }
  const sses = runs.map((r) => r.finalSSE).sort((a, b) => a - b)
  const bestSSE = sses[0] ?? 0
  const worstSSE = sses[sses.length - 1] ?? 0
  const medianSSE =
    sses.length % 2 === 1
      ? sses[(sses.length - 1) / 2]
      : (sses[sses.length / 2 - 1] + sses[sses.length / 2]) / 2
  const meanSSE = sses.reduce((s, v) => s + v, 0) / (sses.length || 1)
  const stdSSE = Math.sqrt(sses.reduce((s, v) => s + (v - meanSSE) ** 2, 0) / (sses.length || 1))
  const tol = Math.max(1e-3, bestSSE * 0.02)
  const nearBestCount = runs.filter((r) => r.finalSSE <= bestSSE + tol).length
  const stabilityRatio = nearBestCount / (runs.length || 1)

  return {
    runs,
    bestRun: runs.reduce((best, r) => (r.finalSSE < best.finalSSE ? r : best), runs[0]),
    bestSSE: roundTo(bestSSE, 3),
    worstSSE: roundTo(worstSSE, 3),
    medianSSE: roundTo(medianSSE, 3),
    meanSSE: roundTo(meanSSE, 3),
    stdSSE: roundTo(stdSSE, 3),
    nearBestCount,
    stabilityRatio: roundTo(stabilityRatio, 3),
  }
}

/* ============================================================================
 * 2. 动态规划实验室（dynamic-programming）
 * ========================================================================== */

export const DP_PRESETS = {
  greedyTrap: {
    id: 'greedyTrap',
    label: '贪心必败反例',
    description: '预算上限 W = 6。项目 A 性价比最高（7/4 = 1.75），但拿了 A 后剩余容量 2 装不下任何其他项目；动态规划放弃 A 改选 B+C，总收益从 7 提升至 10。',
    capacity: 6,
    items: [
      { id: 'A', name: '项目 A（高性价比大件）', weight: 4, value: 7 },
      { id: 'B', name: '项目 B（均衡模块一）', weight: 3, value: 5 },
      { id: 'C', name: '项目 C（均衡模块二）', weight: 3, value: 5 },
    ],
  },
  standard: {
    id: 'standard',
    label: '多阶段预算配置',
    description: '预算上限 W = 8，4 个候选建模子项目。演示子问题状态转移、容量余量约束与最优路径回溯。',
    capacity: 8,
    items: [
      { id: 'A', name: '数据清洗模块', weight: 2, value: 3 },
      { id: 'B', name: '特征工程模块', weight: 3, value: 5 },
      { id: 'C', name: '预测模型模块', weight: 4, value: 7 },
      { id: 'D', name: '敏感性验证模块', weight: 5, value: 8 },
    ],
  },
  zeroCapacity: {
    id: 'zeroCapacity',
    label: '零容量边界（W = 0）',
    description: '预算上限为 0 的极端边界：所有状态 dp[i][0] 恒为 0，用于核验边界条件与空决策集合。',
    capacity: 0,
    items: [
      { id: 'A', name: '项目 A', weight: 2, value: 4 },
      { id: 'B', name: '项目 B', weight: 3, value: 6 },
    ],
  },
  infeasible: {
    id: 'infeasible',
    label: '全不可行边界（容量不足）',
    description: '预算上限 W = 2，但所有项目最低成本均 ≥ 4。DP 转移表全 0 且显式标注无可行项目入选。',
    capacity: 2,
    items: [
      { id: 'A', name: '重型仿真 A', weight: 4, value: 9 },
      { id: 'B', name: '重型仿真 B', weight: 5, value: 11 },
      { id: 'C', name: '重型仿真 C', weight: 6, value: 13 },
    ],
  },
}

const MAX_KNAPSACK_CAPACITY = 24

function sanitizeKnapsackInputs(items = [], rawCapacity = 0) {
  const warnings = []
  const rawCapNum = Number(rawCapacity)
  let capacity
  if (!Number.isFinite(rawCapNum)) {
    warnings.push('容量不是有效有限数值，已修正为 0。')
    capacity = 0
  } else {
    capacity = Math.floor(rawCapNum)
    if (capacity < 0) {
      warnings.push('容量不能为负数，已修正为 0。')
      capacity = 0
    } else if (capacity > MAX_KNAPSACK_CAPACITY) {
      warnings.push(`为保证状态表清晰可读，演示容量上限截断为 ${MAX_KNAPSACK_CAPACITY}。`)
      capacity = MAX_KNAPSACK_CAPACITY
    }
  }

  const sourceItems = Array.isArray(items) ? items : []
  if (!Array.isArray(items)) {
    warnings.push('项目列表格式无效，已按空列表处理。')
  }

  const cleanItems = []
  sourceItems.forEach((it, idx) => {
    if (!it || typeof it !== 'object') {
      warnings.push(`第 ${idx + 1} 项不是有效对象，已忽略。`)
      return
    }
    const id = it.id || String.fromCharCode(65 + idx)
    const name = it.name || `项目 ${idx + 1}`

    const rawWeight = Number(it.weight)
    let weight = Math.floor(rawWeight)
    if (!Number.isFinite(rawWeight) || weight < 1) {
      warnings.push(`项目 ${id} 成本无效或小于 1，已修正为 1。`)
      weight = 1
    }

    const rawValue = Number(it.value)
    let value = rawValue
    if (!Number.isFinite(rawValue) || value < 0) {
      warnings.push(`项目 ${id} 收益无效或为负数，已修正为 0。`)
      value = 0
    }

    cleanItems.push({ id, name, weight, value })
  })

  return { capacity, cleanItems, warnings }
}

export function solveKnapsackDP(items = [], rawCapacity = 0) {
  const { capacity, cleanItems, warnings } = sanitizeKnapsackInputs(items, rawCapacity)

  const n = cleanItems.length
  const dp = Array.from({ length: n + 1 }, () => new Array(capacity + 1).fill(0))
  const choice = Array.from({ length: n + 1 }, () => new Array(capacity + 1).fill('skip'))
  const steps = []

  for (let i = 1; i <= n; i++) {
    const item = cleanItems[i - 1]
    for (let w = 0; w <= capacity; w++) {
      const skipVal = dp[i - 1][w]
      const canTake = item.weight <= w
      const takeVal = canTake ? dp[i - 1][w - item.weight] + item.value : -Infinity
      const chosen = canTake && takeVal > skipVal ? 'take' : 'skip'
      const bestVal = chosen === 'take' ? takeVal : skipVal
      dp[i][w] = bestVal
      choice[i][w] = chosen

      const deps = [{ i: i - 1, w, kind: 'skip', value: skipVal }]
      if (canTake) {
        deps.push({ i: i - 1, w: w - item.weight, kind: 'take', value: dp[i - 1][w - item.weight] })
      }

      steps.push({
        stepIndex: steps.length,
        i,
        w,
        item,
        skipVal,
        takeVal: canTake ? takeVal : null,
        canTake,
        chosen,
        bestVal,
        deps,
        explanation: !canTake
          ? `容量 w=${w} 小于 ${item.id} 成本 ${item.weight}，只能不选，沿用 dp[${i - 1}][${w}] = ${skipVal}。`
          : chosen === 'take'
            ? `选 ${item.id} 可得 dp[${i - 1}][${w - item.weight}] + ${item.value} = ${takeVal} > 不选 ${skipVal}，记录选入。`
            : `选 ${item.id} 得 ${takeVal} 不超过不选的 ${skipVal}，保持不选。`,
      })
    }
  }

  // 回溯最优路径
  const backtrack = []
  const selectedItems = []
  let rem = capacity
  for (let i = n; i >= 1; i--) {
    const act = choice[i][rem]
    const item = cleanItems[i - 1]
    backtrack.push({
      i,
      w: rem,
      itemId: item.id,
      chosen: act,
      dpVal: dp[i][rem],
      nextW: act === 'take' ? rem - item.weight : rem,
    })
    if (act === 'take') {
      selectedItems.push(item)
      rem -= item.weight
    }
  }
  selectedItems.reverse()

  const totalWeight = selectedItems.reduce((s, it) => s + it.weight, 0)
  const totalValue = dp[n][capacity]
  const anyItemFits = cleanItems.some((it) => it.weight <= capacity)
  if (capacity === 0) {
    warnings.push('当前容量 W = 0，处于零容量边界，最优收益恒为 0。')
  } else if (cleanItems.length > 0 && !anyItemFits) {
    warnings.push(`所有项目的最小成本均超过当前容量 W = ${capacity}，无可行项目可选。`)
  }

  return {
    items: cleanItems,
    capacity,
    dp,
    choice,
    steps,
    backtrack,
    selectedItems,
    totalWeight,
    totalValue,
    anyItemFits,
    warnings,
  }
}

export function solveKnapsackGreedy(items = [], rawCapacity = 0, strategy = 'ratio') {
  const { capacity, cleanItems, warnings } = sanitizeKnapsackInputs(items, rawCapacity)

  const ranked = [...cleanItems].sort((a, b) => {
    if (strategy === 'value') return b.value - a.value || a.weight - b.weight
    const ra = a.value / a.weight
    const rb = b.value / b.weight
    return rb - ra || b.value - a.value
  })

  let remaining = capacity
  const selectedItems = []
  const trace = []
  for (const item of ranked) {
    const ratio = roundTo(item.value / item.weight, 3)
    if (item.weight <= remaining) {
      remaining -= item.weight
      selectedItems.push(item)
      trace.push({
        itemId: item.id,
        ratio,
        accepted: true,
        remainingAfter: remaining,
        reason: `按${strategy === 'value' ? '单件收益' : '性价比 ' + ratio}优先检查，剩余容量足够，立即选入。`,
      })
    } else {
      trace.push({
        itemId: item.id,
        ratio,
        accepted: false,
        remainingAfter: remaining,
        reason: `剩余容量 ${remaining} 不足（需 ${item.weight}），被迫跳过。`,
      })
    }
  }

  return {
    strategy,
    capacity,
    selectedItems,
    totalWeight: selectedItems.reduce((s, it) => s + it.weight, 0),
    totalValue: selectedItems.reduce((s, it) => s + it.value, 0),
    remaining,
    trace,
    warnings,
  }
}

export function compareDPvsGreedy(items, capacity, strategy = 'ratio', prevDpTable = null) {
  const dpResult = solveKnapsackDP(items, capacity)
  const greedyResult = solveKnapsackGreedy(items, capacity, strategy)
  const gap = dpResult.totalValue - greedyResult.totalValue
  const isGreedySuboptimal = gap > 1e-9

  // 计算与上一次状态表相比发生变化的转移格，用于“就地调整”即时高亮
  const changedCells = []
  if (Array.isArray(prevDpTable)) {
    for (let i = 1; i <= dpResult.items.length; i++) {
      for (let w = 0; w <= dpResult.capacity; w++) {
        const oldVal = prevDpTable[i]?.[w]
        if (oldVal !== undefined && oldVal !== dpResult.dp[i][w]) {
          changedCells.push(`${i}-${w}`)
        }
      }
    }
  }

  return {
    dpResult,
    greedyResult,
    gap,
    isGreedySuboptimal,
    greedyOptimalityRatio:
      dpResult.totalValue > 0 ? roundTo(greedyResult.totalValue / dpResult.totalValue, 3) : 1,
    changedCells,
  }
}

/* ============================================================================
 * 3. 最短路 Dijkstra 与负权反例实验室（shortest-path）
 * ========================================================================== */

export const SP_NODES = [
  { id: 'S', label: 'S 起点', x: 58, y: 128 },
  { id: 'A', label: 'A 枢纽', x: 185, y: 54 },
  { id: 'B', label: 'B 中转', x: 185, y: 204 },
  { id: 'C', label: 'C 支线', x: 315, y: 204 },
  { id: 'T', label: 'T 终点', x: 392, y: 112 },
]

export const SP_PRESETS = {
  positive: {
    id: 'positive',
    label: '正权标准路网',
    description: '所有边权均为正数。Dijkstra 每次弹出当前距离最小节点并永久锁定，结果与 Bellman-Ford 完全一致。',
    source: 'S',
    target: 'T',
    edges: [
      { id: 'e1', from: 'S', to: 'A', weight: 4 },
      { id: 'e2', from: 'S', to: 'B', weight: 2 },
      { id: 'e3', from: 'B', to: 'A', weight: 1 },
      { id: 'e4', from: 'A', to: 'T', weight: 3 },
      { id: 'e5', from: 'B', to: 'C', weight: 4 },
      { id: 'e6', from: 'C', to: 'T', weight: 2 },
    ],
  },
  negativeTrap: {
    id: 'negativeTrap',
    label: '负权边反例（Dijkstra 失误）',
    description: '边 B→A 权重为 −3。Dijkstra 先将 A 以距离 4 永久锁定；随后处理 B(5) 时虽发现 B→A 可将 A 降为 2、T 降为 4，但因 A 已锁定不再重算而给出错误解 6。',
    source: 'S',
    target: 'T',
    edges: [
      { id: 'e1', from: 'S', to: 'A', weight: 4 },
      { id: 'e2', from: 'S', to: 'B', weight: 5 },
      { id: 'e3', from: 'B', to: 'A', weight: -3 },
      { id: 'e4', from: 'A', to: 'T', weight: 2 },
      { id: 'e5', from: 'B', to: 'C', weight: 2 },
      { id: 'e6', from: 'C', to: 'T', weight: 6 },
    ],
  },
  negativeCycle: {
    id: 'negativeCycle',
    label: '负权环不可解边界',
    description: '存在有向负权环 A→B→C→A（总权 1 − 4 + 1 = −2 < 0），每绕一圈总代价无限下降，不存在有限最短路。',
    source: 'S',
    target: 'T',
    edges: [
      { id: 'e1', from: 'S', to: 'A', weight: 2 },
      { id: 'e2', from: 'A', to: 'B', weight: 1 },
      { id: 'e3', from: 'B', to: 'C', weight: -4 },
      { id: 'e4', from: 'C', to: 'A', weight: 1 },
      { id: 'e5', from: 'C', to: 'T', weight: 3 },
      { id: 'e6', from: 'S', to: 'B', weight: 6 },
    ],
  },
  unreachable: {
    id: 'unreachable',
    label: '目标不可达边界',
    description: '终点 T 缺少可达入边，距离保持 ∞，用于检验不可达情形的距离表与前驱树诊断。',
    source: 'S',
    target: 'T',
    edges: [
      { id: 'e1', from: 'S', to: 'A', weight: 3 },
      { id: 'e2', from: 'S', to: 'B', weight: 5 },
      { id: 'e3', from: 'B', to: 'A', weight: 2 },
      { id: 'e4', from: 'B', to: 'C', weight: 3 },
    ],
  },
}

function reconstructPath(prev, source, target, maxSteps = 20) {
  if (source === target) return [source]
  const path = []
  let curr = target
  const seen = new Set()
  while (curr != null && path.length <= maxSteps) {
    if (seen.has(curr)) return []
    seen.add(curr)
    path.push(curr)
    if (curr === source) break
    curr = prev[curr]
  }
  if (path[path.length - 1] !== source) return []
  return path.reverse()
}

function sanitizeShortestPathGraph(nodes, edges) {
  const rawNodes = Array.isArray(nodes) ? nodes : []
  const rawEdges = Array.isArray(edges) ? edges : []
  const nodeIds = []
  const nodeSet = new Set()
  for (const n of rawNodes) {
    if (!n || typeof n !== 'object' || n.id == null) continue
    if (!nodeSet.has(n.id)) {
      nodeSet.add(n.id)
      nodeIds.push(n.id)
    }
  }
  const cleanEdges = []
  for (const edge of rawEdges) {
    if (!edge || typeof edge !== 'object') continue
    const weight = Number(edge.weight)
    if (!Number.isFinite(weight)) continue
    if (!nodeSet.has(edge.from) || !nodeSet.has(edge.to)) continue
    cleanEdges.push({ ...edge, weight })
  }
  return { nodeIds, nodeSet, cleanEdges }
}

export function runDijkstraTrace(nodes, edges, source = 'S', target = 'T') {
  const { nodeIds, nodeSet, cleanEdges } = sanitizeShortestPathGraph(nodes, edges)
  const dist = {}
  const prev = {}
  for (const id of nodeIds) {
    dist[id] = id === source ? 0 : Infinity
    prev[id] = null
  }
  const settled = new Set()
  const steps = []
  const missedUpdates = []
  const hasNegativeEdge = cleanEdges.some((e) => e.weight < 0)

  const snapshot = (payload) => {
    steps.push({
      stepIndex: steps.length,
      settled: [...settled],
      dist: { ...dist },
      prev: { ...prev },
      ...payload,
    })
  }

  snapshot({
    phase: 'init',
    currentNode: source,
    activeEdge: null,
    relaxed: false,
    skippedSettledNegative: false,
    note: `初始化：令 dist[${source}] = 0，其余节点距离为 ∞，等待优先队列弹出最小未锁定节点。`,
  })

  while (settled.size < nodeIds.length) {
    // 选出未锁定中距离最小者
    let u = null
    let bestD = Infinity
    for (const id of nodeIds) {
      if (!settled.has(id) && dist[id] < bestD) {
        bestD = dist[id]
        u = id
      }
    }
    if (u === null) break

    settled.add(u)
    snapshot({
      phase: 'pop',
      currentNode: u,
      activeEdge: null,
      relaxed: false,
      skippedSettledNegative: false,
      note: `弹出并永久锁定节点 ${u}（当前最短估计 dist[${u}] = ${dist[u]}）。`,
    })

    const outgoing = cleanEdges.filter((e) => e.from === u)
    for (const edge of outgoing) {
      const v = edge.to
      const w = edge.weight
      const cand = dist[u] + w
      if (settled.has(v)) {
        if (cand < dist[v]) {
          missedUpdates.push({
            edgeId: edge.id,
            from: u,
            to: v,
            weight: w,
            lockedDist: dist[v],
            betterDist: cand,
          })
          snapshot({
            phase: 'relax',
            currentNode: u,
            activeEdge: edge,
            relaxed: false,
            skippedSettledNegative: true,
            note: `冲突告警：边 ${u}→${v}（权 ${w}）可给出更短距离 ${cand} < 已锁定 dist[${v}]=${dist[v]}，但 Dijkstra 假定已锁定节点不可回退，因而错失该更新。`,
          })
        }
        continue
      }
      if (cand < dist[v]) {
        const old = dist[v]
        dist[v] = cand
        prev[v] = u
        snapshot({
          phase: 'relax',
          currentNode: u,
          activeEdge: edge,
          relaxed: true,
          skippedSettledNegative: false,
          note: `松弛成功：经 ${u}→${v}（权 ${w}）将 dist[${v}] 从 ${old === Infinity ? '∞' : old} 更新为 ${cand}，前驱设为 ${u}。`,
        })
      } else {
        snapshot({
          phase: 'relax',
          currentNode: u,
          activeEdge: edge,
          relaxed: false,
          skippedSettledNegative: false,
          note: `检查边 ${u}→${v}（权 ${w}）：候选距离 ${cand} 不优于当前 dist[${v}]=${dist[v] === Infinity ? '∞' : dist[v]}，保持不变。`,
        })
      }
    }
  }

  const hasTarget = nodeSet.has(target)
  const targetDist = hasTarget ? dist[target] : Infinity
  const reachable = hasTarget && Number.isFinite(dist[target])
  const path = reachable ? reconstructPath(prev, source, target, nodeIds.length + 2) : []

  snapshot({
    phase: 'done',
    currentNode: null,
    activeEdge: null,
    relaxed: false,
    skippedSettledNegative: false,
    note: reachable
      ? `Dijkstra 结束：输出 ${source}→${target} 路径 ${path.join(' → ')}，总代价 ${targetDist}。`
      : `Dijkstra 结束：从 ${source} 无法到达 ${target}（dist[${target}] = ∞）。`,
  })

  return {
    steps,
    finalDist: dist,
    finalPrev: prev,
    path,
    targetDist,
    reachable,
    hasNegativeEdge,
    missedUpdates,
  }
}

export function runBellmanFordCheck(nodes, edges, source = 'S', target = 'T') {
  const { nodeIds, nodeSet, cleanEdges } = sanitizeShortestPathGraph(nodes, edges)
  const dist = {}
  const prev = {}
  for (const id of nodeIds) {
    dist[id] = id === source ? 0 : Infinity
    prev[id] = null
  }

  for (let round = 1; round <= nodeIds.length - 1; round++) {
    let updated = false
    for (const edge of cleanEdges) {
      const w = edge.weight
      if (Number.isFinite(dist[edge.from]) && dist[edge.from] + w < dist[edge.to]) {
        dist[edge.to] = dist[edge.from] + w
        prev[edge.to] = edge.from
        updated = true
      }
    }
    if (!updated) break
  }

  let hasNegativeCycle = false
  const cycleNodes = new Set()
  for (const edge of cleanEdges) {
    const w = edge.weight
    if (Number.isFinite(dist[edge.from]) && dist[edge.from] + w < dist[edge.to]) {
      hasNegativeCycle = true
      cycleNodes.add(edge.from)
      cycleNodes.add(edge.to)
    }
  }

  const hasTarget = nodeSet.has(target)
  const reachable = hasTarget && !hasNegativeCycle && Number.isFinite(dist[target])
  const path = reachable ? reconstructPath(prev, source, target, nodeIds.length + 2) : []
  const targetDist = !hasTarget ? Infinity : hasNegativeCycle ? -Infinity : dist[target]

  return {
    dist,
    prev,
    path,
    targetDist,
    reachable,
    hasNegativeCycle,
    cycleNodes: [...cycleNodes],
  }
}

export function compareShortestPath(nodes, edges, source = 'S', target = 'T') {
  const dijkstra = runDijkstraTrace(nodes, edges, source, target)
  const bellmanFord = runBellmanFordCheck(nodes, edges, source, target)

  let status = 'optimal'
  let dijkstraFailed = false
  let discrepancy = 0
  let failureReason = ''

  if (bellmanFord.hasNegativeCycle) {
    status = 'negative-cycle'
    dijkstraFailed = true
    failureReason = `检测到从起点可达的负权环（涉及节点：${bellmanFord.cycleNodes.join('、')}），最短路无下界，Dijkstra 与 Bellman-Ford 均不可输出有限最优路径。`;
  } else if (!bellmanFord.reachable) {
    status = 'unreachable'
    failureReason = `从起点 ${source} 到终点 ${target} 不存在可行路径（dist[${target}] = ∞）。`
  } else if (
    !dijkstra.reachable ||
    Math.abs(dijkstra.targetDist - bellmanFord.targetDist) > 1e-9 ||
    dijkstra.missedUpdates.length > 0
  ) {
    const targetWrong = !dijkstra.reachable || dijkstra.targetDist > bellmanFord.targetDist + 1e-9
    discrepancy = targetWrong && dijkstra.reachable ? dijkstra.targetDist - bellmanFord.targetDist : 0
    if (targetWrong) {
      status = 'dijkstra-suboptimal'
      dijkstraFailed = true
      failureReason = `存在负权边导致 Dijkstra 贪心锁死：输出代价 ${dijkstra.targetDist}（${dijkstra.path.join('→')}），而真实最短路为 ${bellmanFord.targetDist}（${bellmanFord.path.join('→')}），多花 ${discrepancy}。`;
    } else if (dijkstra.missedUpdates.length > 0) {
      status = 'dijkstra-suboptimal'
      dijkstraFailed = true
      failureReason = `虽对当前终点碰巧数值一致，但中间节点在永久标号后被负权边反超（${dijkstra.missedUpdates.length} 次错失松弛），Dijkstra 正确性前提已破坏。`;
    }
  }

  return {
    dijkstra,
    bellmanFord,
    status,
    dijkstraFailed,
    discrepancy,
    failureReason,
  }
}
